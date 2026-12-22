import { Button, Modal } from 'antd';
import { DownloadOutlined, MobileOutlined } from '@ant-design/icons';
import { useState, useSyncExternalStore } from 'react';
import { installState, promptInstall, subscribeInstall } from '../../../infrastructure/pwa/installPrompt';
import { ProfileOption } from './ProfileOption';

export function InstallAppOption() {
  const state = useSyncExternalStore(subscribeInstall, installState);
  const [instructions, setInstructions] = useState(false);
  const [busy, setBusy] = useState(false);
  async function install() {
    if (busy) return;
    setBusy(true);
    try { if (!(await promptInstall())) setInstructions(true); }
    finally { setBusy(false); }
  }
  if (state.installed) return null;
  return <>
    <ProfileOption icon={<DownloadOutlined />} title="Install app" description="Add Fabric Ledger to your Home Screen" onClick={() => { void install(); }} disabled={busy} />
    <Modal open={instructions} title="Install Fabric Ledger" rootClassName="app-sheet" width={480} centered
      onCancel={() => setInstructions(false)} footer={<Button type="primary" onClick={() => setInstructions(false)}>Done</Button>}>
      <div className="profile-install-guide">
        <div className="profile-install-intro"><MobileOutlined aria-hidden="true" /><p>Open Fabric Ledger from your Home Screen, just like your other apps.</p></div>
        {state.ios ? <>
          <ol>
            <li>In Chrome or Safari, tap the Share button near the address bar.</li>
            <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong>. If offered, enable Open as Web App.</li>
          </ol>
          <p className="field-hint">If Chrome does not show Add to Home Screen, open the same website in Safari and try its Share menu.</p>
        </> : <>
          <ol>
            <li>Open your browser's menu.</li>
            <li>Choose Install app, Install page as app, or Add to Home Screen, if available.</li>
            <li>Confirm the installation.</li>
          </ol>
          <p className="field-hint">If installation is unavailable, open the production website in a regular browser tab over HTTPS and try again.</p>
        </>}
        <p className="profile-install-note">Before switching to the installed app, let your pending records sync and keep a backup. On iPhone the installed app may need a separate sign-in.</p>
      </div>
    </Modal>
  </>;
}
