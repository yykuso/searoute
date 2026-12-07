/**
 * お問い合わせページ（/contact。contact.html）のエントリーポイント
 * 本文はビルド時にプリレンダリング済み。CSS・アクセス解析（同意済みのときだけ）と送信の動作を読み込む
 */
import '../styles/tailwind.css';
import { sendContact } from '../adapters/contact/contactApi';
import { createTurnstileWidget } from '../adapters/contact/turnstileAdapter';
import { getTurnstileSiteKey } from '../config/contactForm';
import { bindContactForm } from '../presentation/infoPages/contactFormBinding';
import { bindSiteMenu } from '../presentation/common/siteMenuBinding';
import { startStaticPageAnalytics } from './staticPageAnalytics';

bindSiteMenu();
startStaticPageAnalytics();
void bindContactForm({
    siteKey: getTurnstileSiteKey(window.location.hostname),
    createWidget: (container, siteKey) => createTurnstileWidget(container, siteKey),
    send: (payload) => sendContact(payload),
});
