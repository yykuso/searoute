/** 利用規約ページ（/terms。雛形は terms.html） */
import { CONTACT_FORM_URL, OPERATOR_HANDLE, OPERATOR_NAME } from '../common/siteInfo';
import { BulletList, InfoPageLayout, Section, TextLink } from './InfoPageLayout';

const TERMS_ESTABLISHED = '2026年12月2日';
const TERMS_REVISED = '2026年12月24日';

export function TermsPage() {
    return (
        <InfoPageLayout title="利用規約">
            <p>
                この利用規約（以下「本規約」）は、{OPERATOR_NAME}（{OPERATOR_HANDLE}。以下「運営者」）が運営する「おでかけ航路マップ」（以下「当サイト」）の利用条件を定めるものです。
            </p>
            <Section title="適用">
                <p>本規約は、当サイトを利用するすべての方に適用されます。当サイトを利用した場合、本規約に同意したものとみなします。</p>
            </Section>
            <Section title="掲載情報について">
                <p>
                    運航状況・時刻・運賃・乗り場などは変更されることがあります。当サイトは予約や乗船の手続きを行うものではありません。ご利用の際は、必ず運航事業者の公式サイト等で最新の情報をご確認ください。
                </p>
                <p>航路の線や港の位置はおおよそのものです。航海には使用できません。</p>
            </Section>
            <Section title="禁止事項">
                <p>当サイトの利用にあたり、次の行為を禁止します。</p>
                <BulletList>
                    <li>法令または公序良俗に反する行為</li>
                    <li>サーバーに過度な負荷をかけるなど、当サイトの運営を妨げる行為</li>
                    <li>運営者や第三者の権利・利益を侵害する行為</li>
                    <li>運営者や当サイトになりすます行為</li>
                </BulletList>
            </Section>
            <Section title="著作権とデータの利用">
                <p>
                    当サイトの航路・港データは ODbL、ソースコードは MIT License で公開しています。利用条件や、背景地図・画像などの権利については、
                    <TextLink href="/data">データ・ライセンス</TextLink>
                    をご確認ください。
                </p>
                <p>本規約は、これらのライセンスで認められた利用を制限するものではありません。</p>
            </Section>
            <Section title="外部リンク・外部サービス">
                <p>当サイトからリンクしている外部サイトや、当サイトが利用している外部サービスの内容について、運営者は責任を負いません。</p>
            </Section>
            <Section title="免責事項">
                <p>情報の正確性には努めていますが、内容の保証はできません。詳細や最新情報は必ず公式サイト等でご確認ください。</p>
                <p>
                    当サイトの情報の利用、または当サイトの変更・中断・終了によって生じた損害等について、運営者は一切責任を負いません。ただし、消費者契約法その他の法令により免責が認められない場合は、この限りではありません。
                </p>
            </Section>
            <Section title="サービスの変更・終了">
                <p>運営者は、予告なく当サイトの内容を変更し、または提供を中断・終了することがあります。</p>
            </Section>
            <Section title="規約の変更">
                <p>運営者は、必要に応じて本規約を変更することがあります。変更後の規約は、当サイトに掲載した時点から効力を生じます。</p>
            </Section>
            <Section title="準拠法">
                <p>本規約の解釈には、日本法を適用します。</p>
            </Section>
            <Section title="お問い合わせ">
                <p>
                    本規約についてのお問い合わせは、
                    <TextLink href={CONTACT_FORM_URL}>お問い合わせフォーム</TextLink>
                    からお送りください。
                </p>
            </Section>
            <p className="mt-8 text-slate-500">制定日：{TERMS_ESTABLISHED}／改定日：{TERMS_REVISED}</p>
        </InfoPageLayout>
    );
}
