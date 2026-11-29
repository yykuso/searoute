/**
 * プライバシーポリシーページ（/privacy。privacy.html）のエントリーポイント
 * 本文はビルド時にプリレンダリング済み。CSS とアクセス解析（同意済みのときだけ）を読み込む
 */
import '../styles/tailwind.css';
import { startStaticPageAnalytics } from './staticPageAnalytics';

startStaticPageAnalytics();
