/** ご利用方法ページ（/guide。雛形は guide.html）。地図の操作と、ホーム画面への追加（アプリとして使う）の手順 */
import type { ReactNode } from 'react';
import { BulletList, InfoPageLayout, Section, TextLink } from './InfoPageLayout';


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
            </Section>
            <Section title="航路を共有する">
                <p>
                    詳しい情報の右上にある共有ボタンを押すと、その航路を表示した状態の地図を開く URL がコピーされます。メッセージや SNS に貼り付けて共有できます。
                </p>
            </Section>
            <Section title="表示する航路を選ぶ">
                <p>地図の右上にある、2つの地点を曲がった線で結んだボタンで、表示する航路を選べます。</p>
                <BulletList>
                    <li>航路・港：国内航路・国際航路・海外の航路（韓国）・港・観光周遊船・空港などから、表示するものを選びます。空港を選ぶと、そこから飛ぶ路線と行き先を表示します。</li>
                    <li>運航：就航中・季節運航・休止中から、表示する航路を選びます。線は就航中が実線、季節運航が破線、休止中が細線です。</li>
                    <li>載せる：自動車・バイク・自転車を選ぶと、それを載せられる航路だけを表示します（情報は準備中のため、一部の航路だけです）。</li>
                </BulletList>
                <p>絞り込み中はボタンに青い点が付きます。「解除」で元に戻せます。</p>
            </Section>
            <Section title="背景の地図を切り替える">
                <p>地図の右上にある重なった四角のボタンで、背景の地図を切り替えられます。</p>
                <BulletList>
                    <li>地図の種類：背景の地図を1つ選びます。</li>
                    <li>重ねて表示：航空写真や鉄道路線図などを地図に重ねます。</li>
                </BulletList>
                <p>選んだ地図・絞り込みの設定と表示していた場所は、次に開いたときも引き継がれます。</p>
            </Section>
            <Section title="地域や国へ移動する">
                <p>
                    地図の右上にある地球のボタンで、日本の地域や海外の国を選ぶと、その場所へ地図が移動します。海外の国を選んだときは、その国の中の航路も表示します。
                </p>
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
        </InfoPageLayout>
    );
}
