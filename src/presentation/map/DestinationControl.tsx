/**
 * 行き先を選んで地図を動かすボタンとパネル（右上の3つ目のボタン #destination-control）
 * 日本は地域、海外は国から選ぶ。選ぶとパネルを閉じて、そこへ移動する
 */
import { useContext, useState } from 'react';
import type { DestinationViewModel } from '../../application/viewModels/destinationViewModel';
import { JAPAN_AREAS } from '../../config/japanAreas';
import { regionLabel } from '../../domain/portPage';
import { WORLD_REGION_LABELS } from '../../domain/worldRegion';
import type { WorldRegion } from '../../domain/worldRegion';
import { CountryFlag } from '../common/CountryFlag';
import { Icon } from '../common/Icon';
import { useViewModelState } from '../hooks/useViewModelState';
import { ClosePanelContext } from './closePanelContext';
import { ControlPanel } from './ControlPanel';

type Tab = 'japan' | WorldRegion;

const REGION_TABS = (Object.entries(WORLD_REGION_LABELS) as [WorldRegion, string][]).filter(([region]) => region !== 'other');

function JapanAreas({ viewModel }: { viewModel: DestinationViewModel }) {
    const closePanel = useContext(ClosePanelContext);
    return JAPAN_AREAS.map(({ label, bbox }) => (
        <button key={label} type="button" onClick={() => { closePanel(); viewModel.showArea(bbox); }}>{label}</button>
    ));
}

function Countries({ viewModel, region }: { viewModel: DestinationViewModel; region: WorldRegion }) {
    const { status, regions } = useViewModelState(viewModel);
    const closePanel = useContext(ClosePanelContext);
    if (status === 'error') {
        return (
            <>
                <p>国の一覧を読み込めませんでした。</p>
                <button type="button" onClick={() => { void viewModel.load(); }}>もう一度読み込む</button>
            </>
        );
    }
    if (status !== 'ready') return <p>読み込み中…</p>;
    return regions.find((group) => group.region === region)?.countries.map(({ country }) => (
        <button key={country} type="button" onClick={() => { closePanel(); void viewModel.showCountry(country); }}>
            <CountryFlag country={country} />
            {regionLabel(country)}
        </button>
    ));
}

export function DestinationControl({ container, viewModel }: { container: HTMLElement; viewModel: DestinationViewModel }) {
    const [tab, setTab] = useState<Tab>('japan');
    const { status, regions } = useViewModelState(viewModel);
    // 航路のある国がない地域は出さない。国の一覧を読むまで（と、読めないとき）はアジアだけ出しておく
    const regionTabs = REGION_TABS.filter(([key]) => (status === 'ready' ? regions.some(({ region }) => region === key) : key === 'asia'));
    const tabs: [Tab, string][] = [['japan', '日本'], ...regionTabs];
    return (
        <ControlPanel container={container} label="地域・国を選んで移動" icon={<Icon className="fa-solid fa-earth-asia fa-lg" />} onOpen={viewModel.load}>
            <div className="layer-group-title">どこへ移動する？</div>
            <div className="destination-tabs" role="group" aria-label="地域">
                {tabs.map(([key, label]) => (
                    <button key={key} type="button" aria-pressed={key === tab} onClick={() => setTab(key)}>{label}</button>
                ))}
            </div>
            {/* key: 切り替えたら一覧のスクロールを先頭に戻す */}
            <div className="destination-list" role="group" aria-label="行き先" key={tab}>
                {tab === 'japan' ? <JapanAreas viewModel={viewModel} /> : <Countries viewModel={viewModel} region={tab} />}
            </div>
        </ControlPanel>
    );
}
