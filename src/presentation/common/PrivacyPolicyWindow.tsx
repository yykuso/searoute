/**
 * プライバシーポリシーモーダル（#privacy-policy-window）
 */
import { useEffect } from 'react';
import { useModalController, useModalElement } from './ModalContext';
import { Icon } from './Icon';
import { CONTACT_FORM_URL, OPERATOR_HANDLE, OPERATOR_NAME } from './siteInfo';

const HEADING_CLASS = 'flex w-full border-l-4 border-sky-500 bg-slate-100 px-2 py-1 font-semibold text-slate-700';
const LINK_CLASS = 'font-bold text-sky-600 hover:underline';
const PRIVACY_POLICY_UPDATED = '2026年11月29日';

export function PrivacyPolicyWindow() {
    const modals = useModalController();
    const { state, ref } = useModalElement('privacy');

    useEffect(() => {
        const handleKeydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && modals.isOpen('privacy')) {
                modals.close('privacy');
            }
        };
        document.addEventListener('keydown', handleKeydown);
        return () => document.removeEventListener('keydown', handleKeydown);
    }, [modals]);

    return (
        <div id="privacy-policy-window" className="text-xs" style={{ display: state.open ? 'block' : 'none' }} role="dialog" aria-modal="true" aria-labelledby="privacy-policy-title" tabIndex={-1} ref={ref}>
            <div className="modal-header">
                <button type="button" className="modal-close-btn" id="privacy-close-top-btn" aria-label="閉じる" onClick={() => modals.close('privacy')}>
                    <Icon className="fa-solid fa-xmark" />
                </button>
            </div>
            <h2 id="privacy-policy-title" className="heading-tag">プライバシーポリシー</h2>
            <div className="space-y-2 px-2 text-slate-600">
                <section className="space-y-2">
                    <h3 className={HEADING_CLASS}>Cookieの利用について</h3>
                    <p className="pl-3">当サイトでは、以下の目的でCookieを使用しています。</p>
                    <ul className="list-disc list-inside space-y-1 pl-3">
                        <li>地図の表示位置・ズームレベルの記憶</li>
                        <li>各種表示設定の保存</li>
                        <li>Googleアナリティクスによるアクセス解析</li>
                    </ul>
                    <p className="pl-3">Cookieの利用を希望されない場合は、ブラウザの設定によりCookieを無効にすることができます。ただし、一部機能が正常に動作しない場合があります。</p>
                </section>
                <section className="space-y-2">
                    <h3 className={`mt-3 ${HEADING_CLASS}`}>Googleアナリティクス</h3>
                    <p className="pl-3">
                        当サイトはGoogleが提供するアクセス解析ツール「Googleアナリティクス」を利用しています。Googleアナリティクスはトラフィックデータの収集のためにCookieを使用しています。このデータは匿名で収集されており、個人を特定するものではありません。
                    </p>
                    <p className="pl-3">
                        データの収集を望まない場合は、{' '}
                        <a href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>Googleアナリティクス オプトアウト アドオン</a>
                        で無効にできます。利用規約・プライバシーポリシーについては、{' '}
                        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>Googleのプライバシーポリシー</a>をご確認ください。
                    </p>
                </section>
                <section className="space-y-2">
                    <h3 className={`mt-3 ${HEADING_CLASS}`}>外部サービスへの情報送信</h3>
                    <p className="pl-3">
                        当サイトは、以下の外部サービスを利用しています。表示や機能の提供のため、閲覧時にIPアドレス・ブラウザの種類・参照元ページなどの情報が各サービスへ送信されます。各サービスでの取り扱いは、それぞれのプライバシーポリシーをご確認ください。
                    </p>
                    <ul className="list-disc space-y-1 pl-7">
                        <li>
                            <span className="font-semibold text-slate-700">Google Fonts</span>（Google LLC）：文字の表示に使うフォントの読み込み（{' '}
                            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>プライバシーポリシー</a>）
                        </li>
                        <li>
                            <span className="font-semibold text-slate-700">Nominatim</span>（OpenStreetMap Foundation）：地名検索と、地図上の地点の地名の取得。検索語や地点の緯度経度が送信されます（{' '}
                            <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>プライバシーポリシー</a>）
                        </li>
                        <li>
                            <span className="font-semibold text-slate-700">Wikipedia・Wikimedia Commons</span>（Wikimedia Foundation）：船や事業者の画像の検索と表示。事業者名や船名が送信されます（{' '}
                            <a href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy/ja" target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>プライバシーポリシー</a>）
                        </li>
                        <li>
                            <span className="font-semibold text-slate-700">地図タイルの配信元</span>：OpenStreetMap Japan、国土地理院、OpenTopoMap、Thunderforest、Esri、OpenSeaMap、OpenRailwayMap など。表示する地図の範囲が送信されます
                        </li>
                    </ul>
                </section>
                <section className="space-y-2">
                    <h3 className={`mt-3 ${HEADING_CLASS}`}>個人情報の取り扱い</h3>
                    <p className="pl-3">お問い合わせ時に送信された情報は、内容の確認と回答のためにのみ利用します。法令に基づく場合を除き、ご本人の同意なく第三者へ提供しません。</p>
                </section>
                <section className="space-y-2">
                    <h3 className={`mt-3 ${HEADING_CLASS}`}>運営者・お問い合わせ</h3>
                    <p className="pl-3">
                        運営者：{OPERATOR_NAME}（{OPERATOR_HANDLE}）<br />
                        お問い合わせ：{' '}
                        <a href={CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>お問い合わせフォーム</a>
                    </p>
                </section>
                <section className="space-y-2">
                    <h3 className={`mt-3 ${HEADING_CLASS}`}>改定</h3>
                    <p className="pl-3">本ポリシーは、必要に応じて予告なく改定することがあります。改定後の内容は、当サイトに掲載した時点から効力を生じます。</p>
                    <p className="pl-3 text-slate-500">最終更新日：{PRIVACY_POLICY_UPDATED}</p>
                </section>
            </div>
        </div>
    );
}
