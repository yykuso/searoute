/** サイト情報ページ（/about。雛形は about.html） */
import { CONTACT_FORM_URL, OPERATOR_HANDLE, OPERATOR_NAME, OPERATOR_TWITTER_URL } from '../common/siteInfo';
import { BulletList, InfoPageLayout, Section, TextLink } from './InfoPageLayout';

export function AboutPage() {
    return (
        <InfoPageLayout title="サイト情報" current="about">
            <Section title="このサイトについて">
                <p>
                    このサイトは、公共交通による旅を愛する一人の開発者が、「もっと気軽に、直感的に航路情報を探せたら」という想いから生まれました。
                </p>
                <p>
                    日本各地の航路を地図上に集約し、視覚的にわかりやすく表示することで、「地図から航路を探す」「航路から旅のヒントを得る」体験を提供します。
                </p>
                <p>海に囲まれたこの国の旅を、もっと自由に、もっと身近に。次の旅のお供になれば幸いです。</p>
            </Section>
            <Section title="できること">
                <BulletList>
                    <li><TextLink href="/">マップ</TextLink>：地図から航路を探し、運航頻度や公式サイトを確認できます。</li>
                    <li><TextLink href="/routeList">航路一覧</TextLink>：航路名や事業者名などのキーワードで航路を探せます。</li>
                    <li><TextLink href="/port/">港一覧</TextLink>：港や島ごとに、発着する航路と行ける場所を調べられます。</li>
                </BulletList>
                <p>地図の操作や、スマホのホーム画面に追加してアプリのように使う方法は「<TextLink href="/guide">ご利用方法</TextLink>」で紹介しています。</p>
            </Section>
            <Section title="お問い合わせ">
                <p>
                    航路データの追加・修正依頼、機能のご要望、その他のお問い合わせは、
                    <TextLink href={CONTACT_FORM_URL}>お問い合わせフォーム</TextLink>
                    からお送りください。
                </p>
            </Section>
            <Section title="運営者">
                <p>当サイトは、{OPERATOR_NAME}（{OPERATOR_HANDLE}）が個人で開発・運営しています。</p>
                <BulletList>
                    <li><TextLink href={OPERATOR_TWITTER_URL} id="twitter-link">Twitter（{OPERATOR_HANDLE}）</TextLink></li>
                    <li><TextLink href="https://yy-kuso.com/">開発者のサイト</TextLink></li>
                    <li><TextLink href="https://www.amazon.co.jp/hz/wishlist/ls/KF9GONGN9M1K" id="wishlist-link">Amazon ほしいものリスト</TextLink>（運営の励みになります）</li>
                </BulletList>
            </Section>
            <Section title="関連ページ">
                <BulletList>
                    <li><TextLink href="/data">データ・ライセンス</TextLink>：掲載している航路の範囲と、データの使い方</li>
                    <li><TextLink href="/terms">利用規約</TextLink>：利用にあたっての約束と免責事項</li>
                    <li><TextLink href="/privacy">プライバシーポリシー</TextLink>：Cookieやアクセス解析、個人情報の取り扱い</li>
                </BulletList>
            </Section>
        </InfoPageLayout>
    );
}
