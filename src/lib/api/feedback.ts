import { rpc } from './client';

export const feedbackApi = {
  /** Becomes a GitHub issue; see .github/workflows/feedback.yml */
  sendFeedback: (title: string, body: string | null, page: string, screenshot: string | null) =>
    rpc<number>('send_feedback', { p_title: title, p_body: body, p_page: page, p_screenshot: screenshot, p_user_agent: navigator.userAgent }),
};
