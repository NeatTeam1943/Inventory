#!/usr/bin/env python3
"""Turns feedback sent from the app (inventory.feedback, status 'pending') into
GitHub issues. Run by .github/workflows/feedback.yml with the repository's own
GITHUB_TOKEN, so the person who sent it needs no GitHub account.

The screenshot is committed to the 'feedback-screenshots' branch and shown in
the issue. Who sent it comes from their Teamlay profile (set on the server).

Env: SUPABASE_DB_URL, GITHUB_TOKEN, GITHUB_REPOSITORY (owner/name)."""
import base64, json, os, subprocess, sys, urllib.error, urllib.request

DB = os.environ["SUPABASE_DB_URL"]
REPO = os.environ["GITHUB_REPOSITORY"]
TOKEN = os.environ["GITHUB_TOKEN"]
BRANCH = "feedback-screenshots"
API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
POSITIONS = {"member": "חבר/ת צוות", "team_lead": 'רש"צ', "captain": "קפטן/ית", "mentor": "מנטור/ית"}


def sql(query, **vars):
    """Run SQL with psql; values go in as psql variables (:'name'), never pasted into the text."""
    args = ["psql", DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1"]
    for k, v in vars.items():
        args += ["-v", f"{k}={'' if v is None else v}"]
    return subprocess.run(args, input=query, capture_output=True, text=True, check=True).stdout.strip()


def gh(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": f"Bearer {TOKEN}", "Accept": "application/vnd.github+json",
                                          "X-GitHub-Api-Version": "2022-11-28"})
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        if e.code == 404 and method == "GET":
            return None
        raise RuntimeError(f"GitHub {method} {path}: {e.code} {e.read()[:300]!r}")


def ensure_branch():
    if gh("GET", f"/repos/{REPO}/branches/{BRANCH}"):
        return
    default = gh("GET", f"/repos/{REPO}")["default_branch"]
    sha = gh("GET", f"/repos/{REPO}/git/ref/heads/{default}")["object"]["sha"]
    gh("POST", f"/repos/{REPO}/git/refs", {"ref": f"refs/heads/{BRANCH}", "sha": sha})


def upload(fid, data_url):
    head, b64 = data_url.split(",", 1)
    ext = "png" if "png" in head else "jpg"
    path = f"feedback/{fid}.{ext}"
    existing = gh("GET", f"/repos/{REPO}/contents/{path}?ref={BRANCH}")
    gh("PUT", f"/repos/{REPO}/contents/{path}", {
        "message": f"Feedback #{fid} screenshot", "content": b64, "branch": BRANCH,
        **({"sha": existing["sha"]} if existing else {})})
    return f"https://github.com/{REPO}/blob/{BRANCH}/{path}?raw=true"


def issue_body(f, img):
    who = f["user_name"]
    extra = ", ".join(x for x in [f.get("user_team"), POSITIONS.get(f.get("user_position") or "", "")] if x)
    lines = [f"**נשלח על ידי:** {who}" + (f" ({extra})" if extra else ""),
             f"**דף:** `{f.get('page') or '#/'}`",
             f"**מתי:** {f['created_at'][:16].replace('T', ' ')} UTC", ""]
    if f.get("body"):
        lines += [f["body"], ""]
    if img:
        lines += [f"![צילום מסך]({img})", ""]
    lines += ["<details><summary>פרטים טכניים</summary>", "",
              f"- Teamlay feedback #{f['id']}", f"- User id: `{f['user_id']}`",
              f"- Browser: `{(f.get('user_agent') or '').replace('`', '')}`", "", "</details>"]
    return "\n".join(lines)


def main():
    rows = sql("""select coalesce(json_agg(f order by f.id), '[]') from (
                    select id, created_at, user_id, user_name, user_team, user_position, title, body, page, user_agent,
                           screenshot from inventory.feedback where status = 'pending' order by id limit 10) f""")
    pending = json.loads(rows or "[]")
    print(f"{len(pending)} pending feedback")
    failed = 0
    for f in pending:
        try:
            img = None
            if f.get("screenshot"):
                ensure_branch()
                img = upload(f["id"], f["screenshot"])
            issue = gh("POST", f"/repos/{REPO}/issues", {"title": f["title"], "body": issue_body(f, img), "labels": ["feedback"]})
            sql("update inventory.feedback set status = 'sent', sent_at = now(), issue_number = :'num'::int, "
                "issue_url = :'url', error = null, screenshot = null where id = :'id'::bigint",
                num=issue["number"], url=issue["html_url"], id=f["id"])
            print(f"feedback #{f['id']} -> {issue['html_url']}")
        except Exception as e:  # keep going; retry next run, give up after 5 tries
            failed += 1
            print(f"feedback #{f['id']} failed: {e}", file=sys.stderr)
            sql("update inventory.feedback set attempts = attempts + 1, error = left(:'err', 500), "
                "status = case when attempts + 1 >= 5 then 'failed' else 'pending' end where id = :'id'::bigint",
                err=str(e), id=f["id"])
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
