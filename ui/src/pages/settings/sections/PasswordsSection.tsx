import React, { useMemo, useRef, useState } from 'react';
import {
   Copy,
   Download,
   Eye,
   EyeOff,
   KeyRound,
   Plus,
   RefreshCw,
   Search,
   Trash2,
   Upload,
} from 'lucide-react';
import { Button, Input, SettingRow, Switch } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { VaultEntry } from '@/lib/types';
import {
   ConfirmButton,
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';

export const PasswordsSection: React.FC = () => {
   const {
      config,
      zh,
      vaultEntries,
      vaultNeverHosts,
      vaultLoaded,
      generatedPassword,
      clearGeneratedPassword,
      showToast,
      updateConfig,
      withBiometric,
   } = useSettings();

   const [query, setQuery] = useState('');
   const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
   const [editing, setEditing] = useState(false);
   const [editId, setEditId] = useState('');
   const [origin, setOrigin] = useState('');
   const [title, setTitle] = useState('');
   const [username, setUsername] = useState('');
   const [password, setPassword] = useState('');
   const [note, setNote] = useState('');
   const [showFormPass, setShowFormPass] = useState(false);
   const [showGenBox, setShowGenBox] = useState(false);
   const clipTimerRef = useRef<number | null>(null);

   const filtered = useMemo(() => {
      const q = query.trim().toLowerCase();
      if (!q) return vaultEntries;
      return vaultEntries.filter(
         (e) =>
            (e.origin || '').toLowerCase().includes(q) ||
            (e.title || '').toLowerCase().includes(q) ||
            (e.username || '').toLowerCase().includes(q),
      );
   }, [vaultEntries, query]);

   const copySensitive = (val: string, labelZh: string, labelEn: string) => {
      navigator.clipboard?.writeText(val).catch(() => {});
      showToast(
         zh
            ? `已复制${labelZh}（30 秒后自动清空剪贴板）`
            : `Copied ${labelEn} (clears in 30s)`,
      );
      if (clipTimerRef.current) window.clearTimeout(clipTimerRef.current);
      clipTimerRef.current = window.setTimeout(() => {
         navigator.clipboard?.writeText('').catch(() => {});
      }, 30000);
   };

   const openEditor = (entry?: VaultEntry) => {
      if (entry) {
         setEditId(entry.id);
         setOrigin(entry.origin || '');
         setTitle(entry.title || '');
         setUsername(entry.username || '');
         setPassword(entry.password || '');
         setNote(entry.note || '');
      } else {
         setEditId('');
         setOrigin('');
         setTitle('');
         setUsername('');
         setPassword('');
         setNote('');
      }
      setShowFormPass(false);
      setEditing(true);
   };

   const saveEntry = () => {
      const cleanOrigin = origin.trim();
      if (!cleanOrigin || !password) {
         showToast(
            zh ? '请填写网址与密码' : 'Origin and password are required',
         );
         return;
      }
      sendIpc({
         type: 'VAULT_UPSERT',
         id: editId,
         origin: cleanOrigin,
         title: title.trim(),
         username: username.trim(),
         password,
         note: note.trim(),
      });
      setEditing(false);
      showToast(zh ? '已保存登录凭据' : 'Saved login entry');
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '密码保险库' : 'Passwords Vault'}
            desc={
               zh
                  ? '本地加密存储网站账号密码，支持一键强密码生成、CSV 导入导出与剪贴板定时自动清理。'
                  : 'Locally encrypted credentials with strong password generator, CSV import/export, and auto-clearing clipboard.'
            }
            actions={
               <>
                  <Button
                     size="sm"
                     onClick={() => {
                        setShowGenBox((v) => !v);
                        sendIpc({
                           type: 'VAULT_GENERATE_PASSWORD',
                           length: 18,
                           symbols: true,
                        });
                     }}
                  >
                     <KeyRound className="h-3.5 w-3.5" />
                     {zh ? '生成强密码' : 'Generate'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() =>
                        pickJsonFile((csv) => {
                           sendIpc({ type: 'VAULT_IMPORT_CSV', csv });
                           showToast(
                              zh
                                 ? '正在导入 CSV 密码…'
                                 : 'Importing passwords CSV...',
                           );
                        }, '.csv,text/csv,text/plain')
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {zh ? '导入 CSV' : 'Import CSV'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() =>
                        withBiometric(
                           '验证以导出明文密码 CSV',
                           'Verify to export plaintext CSV',
                           () => {
                              sendIpc({ type: 'VAULT_EXPORT_CSV' });
                           },
                        )
                     }
                  >
                     <Download className="h-3.5 w-3.5" />
                     {zh ? '导出 CSV' : 'Export CSV'}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => openEditor()}
                  >
                     <Plus className="h-3.5 w-3.5" />
                     {zh ? '添加账号' : 'Add login'}
                  </Button>
               </>
            }
         />

         <SettingCard className="mb-4">
            <SettingRow
               label={
                  zh
                     ? '生物识别 / 设备凭据保护'
                     : 'Biometric lock for Password Vault & InPrivate'
               }
               hint={
                  zh
                     ? '查看明文密码、导出 CSV 或进入隐私标签前要求系统生物识别 / PIN 验证。'
                     : 'Require OS biometric or device PIN verification before revealing or exporting passwords.'
               }
            >
               <Switch
                  checked={Boolean(config.biometric_lock)}
                  onChange={(nextVal) => {
                     const apply = () =>
                        updateConfig({ biometric_lock: nextVal });
                     if (!nextVal) {
                        withBiometric(
                           '验证以关闭生物识别保护',
                           'Verify to disable biometric lock',
                           apply,
                        );
                     } else {
                        apply();
                     }
                  }}
               />
            </SettingRow>
         </SettingCard>

         {/* Password Generator Drawer */}
         {showGenBox && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-(--r-lg) border border-(--fnx-accent)/40 bg-[var(--fnx-panel)] p-3.5">
               <Input
                  readOnly
                  value={generatedPassword}
                  placeholder={zh ? '正在生成…' : 'Generating...'}
                  className="h-8 flex-1 font-mono text-[13px]"
               />
               <Button
                  size="sm"
                  onClick={() =>
                     sendIpc({
                        type: 'VAULT_GENERATE_PASSWORD',
                        length: 18,
                        symbols: true,
                     })
                  }
               >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {zh ? '换一个' : 'Regenerate'}
               </Button>
               <Button
                  size="sm"
                  variant="primary"
                  disabled={!generatedPassword}
                  onClick={() =>
                     copySensitive(
                        generatedPassword,
                        '生成的密码',
                        'generated password',
                     )
                  }
               >
                  <Copy className="h-3.5 w-3.5" />
                  {zh ? '复制' : 'Copy'}
               </Button>
               <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                     setShowGenBox(false);
                     clearGeneratedPassword();
                  }}
               >
                  ×
               </Button>
            </div>
         )}

         {/* Add / Edit Login Form */}
         {editing && (
            <div className="mb-4 space-y-3 rounded-(--r-lg) border border-[var(--fnx-border-hover)] bg-[var(--fnx-panel)] p-4">
               <div className="text-[13.5px] font-medium text-[var(--fnx-fg)]">
                  {editId
                     ? zh
                        ? '编辑账号凭据'
                        : 'Edit Login'
                     : zh
                       ? '新增账号凭据'
                       : 'Add Login'}
               </div>
               <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Input
                     value={origin}
                     onChange={(e) => setOrigin(e.target.value)}
                     placeholder="https://github.com"
                     className="h-8 font-mono text-[12px]"
                  />
                  <Input
                     value={title}
                     onChange={(e) => setTitle(e.target.value)}
                     placeholder={
                        zh ? '站点备注名（可选）' : 'Label (optional)'
                     }
                     className="h-8 text-[12.5px]"
                  />
                  <Input
                     value={username}
                     onChange={(e) => setUsername(e.target.value)}
                     placeholder={zh ? '用户名 / 邮箱' : 'Username / email'}
                     className="h-8 text-[12.5px]"
                  />
                  <div className="flex items-center gap-1.5">
                     <Input
                        type={showFormPass ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={zh ? '密码' : 'Password'}
                        className="h-8 flex-1 font-mono text-[12px]"
                     />
                     <Button
                        size="sm"
                        onClick={() => {
                           if (!showFormPass && editId) {
                              withBiometric(
                                 '验证以查看明文密码',
                                 'Verify to reveal password',
                                 () => setShowFormPass(true),
                              );
                           } else {
                              setShowFormPass((s) => !s);
                           }
                        }}
                     >
                        {showFormPass ? (
                           <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                           <Eye className="h-3.5 w-3.5" />
                        )}
                     </Button>
                     <Button
                        size="sm"
                        onClick={() => {
                           const chars =
                              'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-';
                           const arr = new Uint32Array(18);
                           crypto.getRandomValues(arr);
                           setPassword(
                              Array.from(
                                 arr,
                                 (n) => chars[n % chars.length],
                              ).join(''),
                           );
                           setShowFormPass(true);
                        }}
                     >
                        {zh ? '生成' : 'Gen'}
                     </Button>
                  </div>
               </div>
               <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={zh ? '备注（可选）' : 'Note (optional)'}
                  className="h-8 text-[12px]"
               />
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setEditing(false)}
                  >
                     {zh ? '取消' : 'Cancel'}
                  </Button>
                  <Button size="sm" variant="primary" onClick={saveEntry}>
                     {zh ? '保存' : 'Save login'}
                  </Button>
               </div>
            </div>
         )}

         {/* Search & List */}
         <div className="mb-3 relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fnx-muted)]" />
            <Input
               value={query}
               onChange={(e) => setQuery(e.target.value)}
               placeholder={zh ? '搜索站点或用户名…' : 'Search saved logins...'}
               className="h-8.5 pl-8.5 text-[12.5px]"
            />
         </div>

         <div className="space-y-2 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3">
            {!vaultLoaded ? (
               <div className="py-6 text-center text-[12.5px] text-[var(--fnx-muted)]">
                  {zh ? '正在加载密码保险库…' : 'Loading saved logins...'}
               </div>
            ) : filtered.length === 0 ? (
               <div className="py-8 text-center text-[13px] text-[var(--fnx-muted)]">
                  {zh ? '暂无已保存的登录账号。' : 'No saved logins found.'}
               </div>
            ) : (
               filtered.map((entry) => {
                  const revealed = Boolean(revealedIds[entry.id]);
                  return (
                     <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-3 py-2.5"
                     >
                        <div className="min-w-0 flex-1">
                           <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-medium text-[var(--fnx-fg)]">
                                 {entry.title || entry.origin}
                              </span>
                              <span className="truncate font-mono text-[11px] text-[var(--fnx-muted)]">
                                 {entry.origin}
                              </span>
                           </div>
                           <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[12px] text-[var(--fnx-secondary)]">
                              <span>{entry.username || '—'}</span>
                              <span className="font-mono text-[11.5px] text-[var(--fnx-muted)]">
                                 {revealed
                                    ? entry.password || ''
                                    : '••••••••••••'}
                              </span>
                           </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                 if (revealed) {
                                    setRevealedIds((m) => ({
                                       ...m,
                                       [entry.id]: false,
                                    }));
                                 } else {
                                    withBiometric(
                                       '验证以查看明文密码',
                                       'Verify to reveal password',
                                       () =>
                                          setRevealedIds((m) => ({
                                             ...m,
                                             [entry.id]: true,
                                          })),
                                    );
                                 }
                              }}
                           >
                              {revealed
                                 ? zh
                                    ? '隐藏'
                                    : 'Hide'
                                 : zh
                                   ? '显示'
                                   : 'Show'}
                           </Button>
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                 navigator.clipboard
                                    ?.writeText(entry.username || '')
                                    .catch(() => {});
                                 showToast(
                                    zh ? '已复制用户名' : 'Copied username',
                                 );
                              }}
                           >
                              {zh ? '账号' : 'User'}
                           </Button>
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                 withBiometric(
                                    '验证以复制密码',
                                    'Verify to copy password',
                                    () =>
                                       copySensitive(
                                          entry.password || '',
                                          '密码',
                                          'password',
                                       ),
                                 )
                              }
                           >
                              {zh ? '密码' : 'Pass'}
                           </Button>
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditor(entry)}
                           >
                              {zh ? '编辑' : 'Edit'}
                           </Button>
                           <ConfirmButton
                              label={zh ? '删除' : 'Del'}
                              variant="ghost"
                              onConfirm={() => {
                                 sendIpc({
                                    type: 'VAULT_DELETE',
                                    id: entry.id,
                                 });
                                 showToast(zh ? '已删除账号' : 'Deleted login');
                              }}
                           />
                        </div>
                     </div>
                  );
               })
            )}
         </div>

         {/* Never-save hosts */}
         {vaultNeverHosts.length > 0 && (
            <>
               <GroupLabel>
                  {zh
                     ? '永不保存密码的站点'
                     : 'Never save passwords for these sites'}
               </GroupLabel>
               <div className="flex flex-wrap gap-1.5 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5">
                  {vaultNeverHosts.map((host) => (
                     <span
                        key={host}
                        className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-2 py-0.5 font-mono text-[11.5px] text-[var(--fnx-fg)]"
                     >
                        <span>{host}</span>
                        <button
                           type="button"
                           onClick={() =>
                              sendIpc({ type: 'VAULT_REMOVE_NEVER_HOST', host })
                           }
                           className="cursor-pointer text-[var(--fnx-muted)] hover:text-[#f87171]"
                        >
                           ×
                        </button>
                     </span>
                  ))}
               </div>
            </>
         )}
      </div>
   );
};
