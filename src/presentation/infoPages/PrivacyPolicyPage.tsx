/** プライバシーポリシーページ（/privacy。雛形は privacy.html） */
import { CONTACT_FORM_URL, OPERATOR_HANDLE, OPERATOR_NAME } from '../common/siteInfo';
import { BulletList, InfoPageLayout, Section, TextLink } from './InfoPageLayout';

const PRIVACY_POLICY_UPDATED = '2026年12月2日';

export function PrivacyPolicyPage() {
    return (
        <InfoPageLayout title="プライバシーポリシー">
            <Section title="Cookieの利用について">
                <p>当サイトでは、以下の目的でCookieを使用しています。</p>
                <BulletList>
                    <li>地図の表示位置・ズームレベルの記憶</li>
                    <li>各種表示設定の保存</li>
                    <li>Googleアナリティクスによるアクセス解析</li>
                </BulletList>
                <p>Cookieの利用を希望されない場合は、ブラウザの設定によりCookieを無効にすることができます。ただし、一部機能が正常に動作しない場合があります。</p>
            </Section>
            <Section title="Googleアナリティクス">
                <p>
                    当サイトはGoogleが提供するアクセス解析ツール「Googleアナリティクス」を利用しています。Googleアナリティクスはトラフィックデータの収集のためにCookieを使用しています。このデータは匿名で収集されており、個人を特定するものではありません。
                </p>
                <p>
                    データの収集を望まない場合は、{' '}
                    <TextLink href="https://tools.google.com/dlpage/gaoptout?hl=ja">Googleアナリティクス オプトアウト アドオン</TextLink>
                    で無効にできます。利用規約・プライバシーポリシーについては、{' '}
                    <TextLink href="https://policies.google.com/privacy">Googleのプライバシーポリシー</TextLink>をご確認ください。
                </p>
            </Section>
            <Section title="外部サービスへの情報送信">
                <p>
                    当サイトは、以下の外部サービスを利用しています。表示や機能の提供のため、閲覧時にIPアドレス・ブラウザの種類・参照元ページなどの情報が各サービスへ送信されます。各サービスでの取り扱いは、それぞれのプライバシーポリシーをご確認ください。
                </p>
                <BulletList>
                    <li>
                        <span className="font-semibold">Google Fonts</span>（Google LLC）：文字の表示に使うフォントの読み込み（{' '}
                        <TextLink href="https://policies.google.com/privacy">プライバシーポリシー</TextLink>）
                    </li>
                    <li>
                        <span className="font-semibold">Nominatim</span>（OpenStreetMap Foundation）：地名検索と、地図上の地点の地名の取得。検索語や地点の緯度経度が送信されます（{' '}
                        <TextLink href="https://osmfoundation.org/wiki/Privacy_Policy">プライバシーポリシー</TextLink>）
                    </li>
                    <li>
                        <span className="font-semibold">Wikipedia・Wikimedia Commons</span>（Wikimedia Foundation）：船や事業者の画像の検索と表示。事業者名や船名が送信されます（{' '}
                        <TextLink href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy/ja">プライバシーポリシー</TextLink>）
                    </li>
                    <li>
                        <span className="font-semibold">Cloudflare Turnstile</span>（Cloudflare, Inc.）：お問い合わせページでのボット対策。IPアドレスやブラウザの情報などが送信されます（{' '}
                        <TextLink href="https://www.cloudflare.com/privacypolicy/">プライバシーポリシー</TextLink>）
                    </li>
                    <li>
                        <span className="font-semibold">地図タイルの配信元</span>：OpenFreeMap、OpenStreetMap Japan、国土地理院、OpenTopoMap、Thunderforest、Esri、OpenSeaMap、OpenRailwayMap など。表示する地図の範囲が送信されます
                    </li>
                </BulletList>
            </Section>
            <Section title="個人情報の取り扱い">
                <p>お問い合わせページでは、種別・本文・メールアドレス（任意）・対象ページのURL（任意）を取得します。不正な送信を防ぐため、IPアドレスも利用します。</p>
                <p>送信された内容は、Cloudflareのサービスを通じて運営者のメールアドレス（Gmail）に届き、対応に必要な期間保管します。</p>
                <p>お問い合わせ時に送信された情報は、内容の確認と回答のためにのみ利用します。法令に基づく場合を除き、ご本人の同意なく第三者へ提供しません。</p>
            </Section>
            <Section title="運営者・お問い合わせ">
                <p>
                    運営者：{OPERATOR_NAME}（{OPERATOR_HANDLE}）<br />
                    お問い合わせ：{' '}
                    <TextLink href={CONTACT_FORM_URL}>お問い合わせフォーム</TextLink>
                </p>
            </Section>
            <Section title="改定">
                <p>本ポリシーは、必要に応じて予告なく改定することがあります。改定後の内容は、当サイトに掲載した時点から効力を生じます。</p>
                <p className="text-slate-500">最終更新日：{PRIVACY_POLICY_UPDATED}</p>
            </Section>
        </InfoPageLayout>
    );
}
