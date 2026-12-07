/** ご利用方法ページ（/guide。雛形は guide.html）。地図の操作と、ホーム画面への追加（アプリとして使う）の手順 */
import type { ReactNode } from 'react';
import { BulletList, InfoPageLayout, Section, TextLink } from './InfoPageLayout';

/** 画面の切り抜き（スマホ表示）。画像は public/img/guide/ に置き、幅・高さは実寸の画素数（表示は横幅を絞る） */
function Screenshot({ src, alt, width, height, caption }: { src: string; alt: string; width: number; height: number; caption: string }) {
    return (
        <figure className="mx-auto w-fit">
            <img
                src={src}
                alt={alt}
                width={width}
                height={height}
                loading="lazy"
                decoding="async"
                className="h-auto w-[min(240px,70vw)] rounded-lg border border-slate-300 shadow-sm"
            />
            <figcaption className="mt-1 text-center text-xs text-slate-500">{caption}</figcaption>
        </figure>
    );
}

/** 端末ごとの手順（見出し＋番号付きの手順） */
function Steps({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div>
            <h3 className="font-bold text-(--rl-sea-ink)">{title}</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-6">{children}</ol>
        </div>
    );
}

export function GuidePage() {
    return (
        <InfoPageLayout title="ご利用方法">
            <p className="px-4">
                <TextLink href="/">マップ</TextLink>
                の使い方と、スマホやパソコンにアプリのように追加する方法を紹介します。スマホでの「タップ」は、パソコンでは「クリック」と読み替えてください。
            </p>
            <Section title="航路の情報を見る">
                <p>地図上の航路の線をタップすると、画面の下（パソコンなど画面が広いときは左側）に詳しい情報が表示されます。</p>
                <BulletList>
                    <li>事業者名・航路名・運行頻度・乗船時間などと、公式サイトへのリンクを確認できます。</li>
                    <li>タップした航路は太く表示され、ほかの航路と見分けられます。</li>
                    <li>航路が重なっている場所では「他◯件」から、近くのほかの航路に切り替えられます。</li>
                </BulletList>
                <Screenshot
                    src="/img/guide/route-detail.webp"
                    alt="航路の線をタップし、画面下に事業者名・航路・運行頻度・乗船時間が表示されたスマホの画面"
                    width={500}
                    height={1013}
                    caption="航路をタップしたところ"
                />
            </Section>
            <Section title="航路を共有する">
                <p>
                    詳しい情報の右上にある共有ボタンを押すと、その航路を表示した状態の地図を開く URL がコピーされます。メッセージや SNS に貼り付けて共有できます。
                </p>
            </Section>
            <Section title="表示する航路を絞り込む">
                <p>地図の右上にある漏斗のボタンで、表示する航路を絞り込めます。</p>
                <BulletList>
                    <li>航路情報：就航中・季節運航・休止中から、表示するものを選びます。線は就航中が実線、季節運航が破線、休止中が細線です。</li>
                    <li>航送可否：自動車・バイク・自転車を選ぶと、それを載せられる航路だけを表示します（情報は準備中のため、一部の航路だけです）。</li>
                </BulletList>
                <Screenshot
                    src="/img/guide/route-filter.webp"
                    alt="就航中・季節運航・休止中と、自動車・バイク・自転車のチェックボックスが並んだ絞り込みのパネル"
                    width={450}
                    height={730}
                    caption="絞り込みのパネル"
                />
            </Section>
            <Section title="背景の地図と表示する情報を切り替える">
                <p>地図の右上にある重なった四角のボタンで、背景の地図や重ねて表示する情報を切り替えられます。</p>
                <BulletList>
                    <li>ベースマップ：背景の地図を選びます。</li>
                    <li>オーバーレイ：航空写真や鉄道路線図などを重ねて表示します。</li>
                    <li>データレイヤー：港湾情報（港の位置）や、国際航路・韓国の国内航路などを表示します。</li>
                </BulletList>
                <p>選んだ地図・絞り込みの設定と表示していた場所は、次に開いたときも引き継がれます。</p>
                <Screenshot
                    src="/img/guide/layers.webp"
                    alt="ベースマップ・オーバーレイ・データレイヤーの一覧が並んだ切り替えのパネル"
                    width={450}
                    height={800}
                    caption="地図の切り替えのパネル"
                />
            </Section>
            <Section title="地点の住所・座標を調べる">
                <BulletList>
                    <li>スマホ：地図を長押しすると、その地点の住所と、Google マップで開くリンクが表示されます。</li>
                    <li>パソコン：地図を右クリックすると、座標のコピーと Google マップで開くメニューが表示されます。</li>
                </BulletList>
            </Section>
            <Section title="アプリとして使う（ホーム画面に追加）">
                <p>
                    ホーム画面やパソコンのアプリ一覧に追加すると、アイコンからすぐに開けて、ブラウザのアドレスバーが無い広い画面で地図を使えます。インストールするものは無く、追加したアイコンを削除すればいつでも元に戻せます。
                </p>
                <Steps title="iPhone・iPad（Safari）">
                    <li>Safari でこのサイトを開きます。</li>
                    <li>共有ボタン（四角から上向きの矢印）をタップします。見当たらないときは、画面下の「…」から「共有」を選びます。</li>
                    <li>「ホーム画面に追加」を選び、「追加」をタップします。</li>
                </Steps>
                <Steps title="Android（Chrome）">
                    <li>Chrome でこのサイトを開きます。</li>
                    <li>右上の「︙」メニューをタップします。</li>
                    <li>「ホーム画面に追加」を選び、「インストール」（または「追加」）をタップします。</li>
                </Steps>
                <Steps title="パソコン（Chrome・Edge）">
                    <li>Chrome または Edge でこのサイトを開きます。</li>
                    <li>アドレスバーの右端に出るインストールのアイコンを押します。見当たらないときは、ブラウザのメニューから「インストール」や「アプリ」の項目を探してください。</li>
                    <li>確認の画面で「インストール」を押します。</li>
                </Steps>
                <Steps title="Mac（Safari）">
                    <li>Safari でこのサイトを開きます。</li>
                    <li>メニューバーの「ファイル」から「Dock に追加」を選び、「追加」を押します。</li>
                </Steps>
                <p className="text-xs text-slate-500">ブラウザのバージョンによって、項目の名前や場所が異なることがあります。</p>
            </Section>
            <p className="mt-8 px-4 text-xs text-slate-500">
                画面の背景地図：OpenFreeMap © OpenMapTiles © OpenStreetMap contributors
            </p>
        </InfoPageLayout>
    );
}
