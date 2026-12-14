import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

type Reading = { TEMPERATURE: number; HUMIDITY: number; SOIL: number; CREATED_AT: string };
type DeviceStatus = 'recent' | 'offline' | 'waiting' | 'unknown';
type State = { latest: Reading | null; history: Reading[]; controls: Record<string, boolean>; deviceStatus?: DeviceStatus };
type IconName = 'temperature' | 'humidity' | 'soil' | 'pump' | 'fan' | 'light' | 'refresh';

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    temperature: <><path d="M14 14.8V5a3 3 0 0 0-6 0v9.8a5 5 0 1 0 6 0Z"/><path d="M11 11v7"/><circle cx="11" cy="19" r="1.5"/></>,
    humidity: <><path d="M12 3s-6.5 7-6.5 11.4a6.5 6.5 0 1 0 13 0C18.5 10 12 3 12 3Z"/><path d="M9 15a3 3 0 0 0 3 3"/></>,
    soil: <><path d="M12 21v-9"/><path d="M12 13c-5.5 0-8-2.8-8-7.5 4.6 0 8 2.2 8 7.5Z"/><path d="M12 16c0-4.1 2.7-6.5 7-6.5 0 4.2-2.5 6.5-7 6.5Z"/></>,
    pump: <><path d="M12 3s-6 6.4-6 10.5a6 6 0 1 0 12 0C18 9.4 12 3 12 3Z"/><path d="M9 14a3 3 0 0 0 3 3"/></>,
    fan: <><circle cx="12" cy="12" r="2"/><path d="M12 10c-1.5-2.4-1-6 1-6 2.5 0 3.5 2.4 1.4 5.4M14 12c2.8-.1 5.7 2 4.6 3.7-1.3 2.1-3.9 1.6-4.8-1.7M10.5 13.5c-1.3 2.5-4.7 3.5-5.6 1.7-1.2-2.2.7-4.1 4-3.5"/></>,
    light: <><path d="M8 15a6 6 0 1 1 8 0c-.8.7-1 1.4-1 2H9c0-.6-.2-1.3-1-2Z"/><path d="M9 20h6M10 17v3M14 17v3"/></>,
    refresh: <><path d="M19 8a7.5 7.5 0 1 0 1 6"/><path d="M19 3v5h-5"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Dashboard({ username, onLogout }: { username: string; onLogout: () => void }) {
  const [data, setData] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  async function refresh() {
    try {
      const response = await fetch('/api/state');
      if (response.status === 401) { onLogout(); return; }
      if (!response.ok) throw new Error('Không kết nối được máy chủ');
      setData(await response.json()); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }
  useEffect(() => { refresh(); const timer = setInterval(refresh, 5000); return () => clearInterval(timer); }, []);
  async function toggle(name: string) {
    setBusy(name);
    try {
      const response = await fetch('/api/controls/' + name, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !data?.controls[name] }) });
      if (response.status === 401) { onLogout(); return; }
      if (!response.ok) throw new Error('Không cập nhật được thiết bị');
      setData(await response.json()); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  }
  const last = data?.latest;
  const formatValue = (value: number | undefined) => value == null ? '--' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(value);
  const status = error ? 'unknown' : data?.deviceStatus ?? 'unknown';
  const statusInfo: Record<DeviceStatus, { label: string; description: string }> = {
    recent: { label: 'Có tín hiệu gần đây', description: 'Backend vừa nhận số liệu từ ESP32.' },
    offline: { label: 'Mất tín hiệu', description: 'Không nhận được số liệu ESP32 trong 90 giây.' },
    waiting: { label: 'Chưa có tín hiệu', description: 'Đang chờ số liệu từ ESP32 kể từ khi backend khởi động.' },
    unknown: { label: 'Không xác định', description: error ? 'Không kết nối được backend để kiểm tra ESP32.' : data && !data.deviceStatus ? 'Backend chưa hỗ trợ trạng thái thiết bị. Hãy khởi động lại backend mới nhất.' : 'Backend chưa kết nối broker hoặc chưa có thông tin.' },
  };
  const metrics: { name: string; value: number | undefined; unit: string; icon: IconName; description: string }[] = [
    { name: 'Nhiệt độ', value: last?.TEMPERATURE, unit: '°C', icon: 'temperature', description: 'Nhiệt độ không khí' },
    { name: 'Độ ẩm không khí', value: last?.HUMIDITY, unit: '%', icon: 'humidity', description: 'Độ ẩm môi trường' },
    { name: 'Độ ẩm đất', value: last?.SOIL, unit: '%', icon: 'soil', description: 'Giá trị cảm biến đất' },
  ];
  const devices: { key: string; name: string; description: string; icon: IconName }[] = [
    { key: 'pump', name: 'Máy bơm', description: 'Hệ thống tưới tiêu', icon: 'pump' },
    { key: 'fan', name: 'Quạt thông gió', description: 'Lưu thông không khí', icon: 'fan' },
    { key: 'light', name: 'Đèn chiếu sáng', description: 'Ánh sáng bổ sung', icon: 'light' },
  ];
  return <main className="app">
    <header className="top">
      <div className="brand"><span className="brand-mark"><Icon name="soil" /></span><span className="brand-copy"><strong>Greenhouse</strong><small>QUẢN LÝ NÔNG TRẠI</small></span></div>
      <div className="account-menu"><span className="account-name">{username}</span><button className="logout-button" onClick={async () => { try { const response = await fetch('/api/session', { method: 'DELETE' }); if (!response.ok) throw new Error(); onLogout(); } catch { setError('Không thể đăng xuất. Vui lòng thử lại.'); } }}>Đăng xuất</button></div>
    </header>
    <div className="heading">
      <div><div className="eyebrow"><span className="eyebrow-line" /> KHÔNG GIAN CỦA BẠN</div><h1>Nông trại <em>thông minh.</em></h1><p>Theo dõi môi trường, chăm sóc nông trại mỗi ngày.</p></div>
      <button className="secondary refresh-button" onClick={refresh}><Icon name="refresh" /> Làm mới dữ liệu</button>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    <div className={'connection-card connection-' + status} role="status" aria-live="polite">
      <div className="connection-copy"><span className="connection-dot" aria-hidden="true" /><div><strong>ESP32 · {statusInfo[status].label}</strong><p>{statusInfo[status].description}</p></div></div>
      <span className="connection-caption">TRẠNG THÁI THIẾT BỊ</span>
    </div>
    <section className="overview">
      <div className="sectionhead"><div><div className="eyebrow">CẢM BIẾN MÔI TRƯỜNG</div><h2>Tổng quan hôm nay</h2></div><span className="muted">{last?.CREATED_AT ? 'Cập nhật ' + new Date(last.CREATED_AT).toLocaleString('vi-VN') : 'Chưa có lần đo'}</span></div>
      <div className="grid metrics-grid">{metrics.map(metric => <article className={'card metric-card metric-' + metric.icon} key={metric.name}>
        <div className="metric-top"><span className="metric-label">{metric.name}</span><span className="icon-box"><Icon name={metric.icon} /></span></div>
        <div className="metric">{formatValue(metric.value)}<small>{metric.unit}</small></div>
        <div className="metric-foot"><span className="metric-line" />{metric.description}</div>
      </article>)}</div>
    </section>
    <section className="section">
      <div className="sectionhead"><div><div className="eyebrow">ĐIỀU KHIỂN TỪ XA</div><h2>Thiết bị của bạn</h2><p>Chọn trạng thái mong muốn cho từng thiết bị.</p></div><span className="section-count">3 thiết bị</span></div>
      <div className="grid devices-grid">{devices.map(device => {
        const enabled = data?.controls[device.key] ?? false;
        return <article className="card device-card" key={device.key}>
          <div className="row"><span className="device-icon"><Icon name={device.icon} /></span><span className={'tag ' + (enabled ? '' : 'off')}>{!data ? 'Chưa có dữ liệu' : enabled ? 'Đã chọn bật' : 'Đã chọn tắt'}</span></div>
          <h3>{device.name}</h3><p>{device.description}</p>
          <div className="device-action"><span>Trạng thái mong muốn</span><button className={'switch ' + (enabled ? 'is-on' : '')} type="button" role="switch" aria-checked={enabled} aria-label={device.name} disabled={!data || busy !== null} onClick={() => toggle(device.key)}><span /></button></div>
        </article>;
      })}</div>
      <p className="device-note">Trạng thái trên web là lệnh đã chọn; thiết bị cần kết nối để nhận lệnh.</p>
    </section>
    <section className="section history-section">
      <div className="sectionhead"><div><div className="eyebrow">DỮ LIỆU CẢM BIẾN</div><h2>Lịch sử gần đây</h2></div><span className="muted">TỐI ĐA 20 LẦN ĐO</span></div>
      <div className="card history-card">{data?.history.length ? <div className="table-wrap"><table><thead><tr><th>THỜI GIAN</th><th>NHIỆT ĐỘ</th><th>ĐỘ ẨM</th><th>ĐỘ ẨM ĐẤT</th></tr></thead><tbody>{data.history.map((reading, i) => <tr key={i}><td>{new Date(reading.CREATED_AT).toLocaleString('vi-VN')}</td><td>{formatValue(reading.TEMPERATURE)} °C</td><td>{formatValue(reading.HUMIDITY)} %</td><td>{formatValue(reading.SOIL)} %</td></tr>)}</tbody></table></div> : <div className="empty-state"><span className="empty-icon"><Icon name="soil" /></span><strong>Chưa có dữ liệu cảm biến</strong><p>Kết nối ESP32 để bắt đầu theo dõi nông trại.</p></div>}</div>
    </section>
    <footer className="footer"><span>GREENHOUSE</span><span>Thiết kế hệ thống nhúng · Lab 3.1</span></footer>
  </main>;
}
function App() {
  const [username, setUsername] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/session')
      .then(async response => {
        if (response.ok) setUsername((await response.json()).username);
        else if (response.status !== 401) setError('Không kết nối được máy chủ.');
      })
      .catch(() => setError('Không kết nối được máy chủ.'))
      .finally(() => setChecking(false));
  }, []);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginName, password }),
      });
      if (response.status === 401) throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
      if (!response.ok) throw new Error('Không thể đăng nhập. Vui lòng thử lại.');
      setUsername((await response.json()).username);
      setPassword('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Không kết nối được máy chủ.'); }
    finally { setLoading(false); }
  }
  if (checking) return <main className="auth-shell"><div className="auth-loading">Đang kiểm tra phiên đăng nhập...</div></main>;
  if (username) return <Dashboard username={username} onLogout={() => { setUsername(null); setError(''); }} />;
  return <main className="auth-shell">
    <section className="auth-card">
      <div className="brand"><span className="brand-mark"><Icon name="soil" /></span><span className="brand-copy"><strong>Greenhouse</strong><small>QUẢN LÝ NÔNG TRẠI</small></span></div>
      <div className="auth-heading"><div className="eyebrow"><span className="eyebrow-line" /> CHÀO MỪNG TRỞ LẠI</div><h1>Chăm sóc<br /><em>từ mọi nơi.</em></h1><p>Đăng nhập để theo dõi và điều khiển nông trại của bạn.</p></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <form className="auth-form" onSubmit={login}>
        <label>Tên đăng nhập<input name="username" autoComplete="username" value={loginName} onChange={event => setLoginName(event.target.value)} required /></label>
        <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
        <button className="login-button" disabled={loading}>{loading ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
      </form>
      <div className="auth-footer">GREENHOUSE <span>·</span> LAB 3.1</div>
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
