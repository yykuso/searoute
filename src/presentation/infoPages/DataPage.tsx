/** データ・ライセンスページ（/data。雛形は data.html） */
import { CONTACT_FORM_URL, OPERATOR_HANDLE } from '../common/siteInfo';
import { BulletList, InfoPageLayout, Section, TextLink } from './InfoPageLayout';

const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/deed.ja';

export function DataPage({ buildNumber }: { buildNumber: string }) {
    return (
        <InfoPageLayout title="データ・ライセンス">
            <Section title="掲載している航路">
                <p>当サイトでは、船による人の移動を目的とした定期航路を主な掲載対象としています。以下に該当する航路は、原則として掲載対象外です。</p>
                <BulletList>
                    <li>発着地が同じ遊覧航路（途中の港で乗降できるものを除く）</li>
                    <li>不定期に運航される航路</li>
                    <li>旅客利用を目的としない業務用航路</li>
                    <li>長期間運休している航路（一部を除く）</li>
                </BulletList>
            </Section>
            <Section title="データの作り方">
                <p>航路の線と港の位置は、運営者が作成しています。</p>
                <p>
                    航路や乗り場を探すためのおおよその位置であり、実際の運航経路や乗り場を厳密に示すものではありません。航海には使用できません。
                </p>
            </Section>
            <Section title="航路・港データの利用">
                <p>
                    当サイトの航路・港データは、クリエイティブ・コモンズの <TextLink href={CC_BY_URL}>CC BY 4.0</TextLink> ライセンスで公開しています。次の条件を守れば、商用を含めて利用できます。
                </p>
                <BulletList>
                    <li>クレジット「{OPERATOR_HANDLE}」と、CC BY 4.0 であることを表示する</li>
                    <li>データを改変した場合は、その旨を表示する</li>
                </BulletList>
                <p className="rounded-lg border border-(--rl-sea) bg-(--rl-sea-tint) px-3 py-2">
                    <span className="block text-xs text-slate-600">表示例（改変した場合）</span>
                    航路データ: <TextLink href="https://x.com/yy_kuso">{OPERATOR_HANDLE}</TextLink>（<TextLink href={CC_BY_URL}>CC BY 4.0</TextLink>）を加工して作成
                </p>
                <p>データは GitHub の <TextLink href="https://github.com/yykuso/searoute-pmtiles">searoute-pmtiles</TextLink> から入手できます。</p>
                <p>この利用条件の対象は航路・港データだけです。背景地図・画像・アイコン・ソースコードには、それぞれ別の利用条件があります。</p>
            </Section>
            <Section title="空港・航空路線データ">
                <p>
                    空港・航空路線は <TextLink href="https://github.com/yykuso/air-routes-data">air-routes-data</TextLink>（
                    <TextLink href="https://creativecommons.org/licenses/by-sa/4.0/deed.ja">CC BY-SA 4.0</TextLink>
                    ）を使用しています。<TextLink href="https://ja.wikipedia.org/">Wikipedia</TextLink>（日本語版・英語版）の空港の記事をもとに、
                    <TextLink href="https://github.com/vradarserver/standing-data">Virtual Radar Server standing-data</TextLink>・
                    <TextLink href="https://ourairports.com/data/">OurAirports</TextLink>・
                    <TextLink href="https://www.wikidata.org/">Wikidata</TextLink> のデータを加えて作成しています。
                </p>
                <p>地図の線は空港どうしを最短で結んだもので、実際の飛行経路ではありません。運休・廃止された路線が含まれることがあります。</p>
            </Section>
            <Section title="背景地図">
                <p>
                    背景地図「OSM Custom」は{' '}
                    <TextLink href="https://github.com/openmaptiles/maptiler-basic-gl-style">MapTiler Basic</TextLink>
                    {' '}（&copy; MapTiler.com &amp; OpenMapTiles contributors、&copy; Mapbox）を改変して作成しています。デザインは{' '}
                    <TextLink href="https://creativecommons.org/licenses/by/4.0/">CC-BY 4.0</TextLink>
                    、コードは BSD 3-Clause（
                    <TextLink href="/style/LICENSE-maptiler-basic.md">ライセンス全文</TextLink>
                    ）です。
                </p>
                <p>背景地図の出典は、地図上に表示しています。地図の画像などを転載・再利用する場合は、各提供元の利用条件をご確認ください。</p>
            </Section>
            <Section title="画像">
                <p>
                    船などの画像には、Wikipedia・Wikimedia Commons のものを表示している場合があります。作者・ライセンスは画像ごとに異なるため、画像に添えた表示とリンク先をご確認ください。
                </p>
            </Section>
            <Section title="アイコン">
                <p>
                    アイコンには <TextLink href="https://fontawesome.com/">Font Awesome Free</TextLink>（アイコンは{' '}
                    <TextLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</TextLink>）を使用しています。
                </p>
            </Section>
            <Section title="ソースコード">
                <p>ソースコードは MIT License で GitHub に公開しています。</p>
                <BulletList>
                    <li>
                        <TextLink href="https://github.com/yykuso/searoute/">searoute</TextLink>：サイト本体（ビルド番号：<span id="site-build-number">{buildNumber}</span>）
                    </li>
                    <li><TextLink href="https://github.com/yykuso/searoute-pmtiles">searoute-pmtiles</TextLink>：航路・港データの作成用プログラム（データは CC BY 4.0）</li>
                </BulletList>
            </Section>
            <Section title="データの修正依頼">
                <p>
                    掲載内容の誤りや、新しい航路の情報は、
                    <TextLink href={CONTACT_FORM_URL}>お問い合わせフォーム</TextLink>
                    からお知らせください。
                </p>
            </Section>
        </InfoPageLayout>
    );
}
