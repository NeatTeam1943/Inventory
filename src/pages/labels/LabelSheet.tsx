import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Label } from './useLabels';

/** The labels as they are printed. */
export function LabelSheet({ labels }: { labels: Label[] }) {
  return (
    <div className="labels">
      {labels.map((l) => (
        <div key={l.key} className="label">
          <QR text={l.url} />
          <div className="label-text">
            {l.code && <div className="label-code" dir="ltr">{l.code}</div>}
            <div className="label-title">{l.title}</div>
            {l.sub && <div className="label-sub">{l.sub}</div>}
            <div className="label-brand" dir="ltr">TeaMlay</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function QR({ text }: { text: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then((s) => { if (alive) setSvg(s); });
    return () => { alive = false; };
  }, [text]);
  return <div className="qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
