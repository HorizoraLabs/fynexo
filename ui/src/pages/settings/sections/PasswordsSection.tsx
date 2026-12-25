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
   Upload,
} from 'lucide-react';
import { Button, Input, SettingRow, Switch } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AutofillProfile, VaultEntry } from '@/lib/types';
import {
   ConfirmButton,
   GroupLabel,
   pickJsonFile,
   SectionFooterActions,
   SectionHeader,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

export const PasswordsSection: React.FC = () => {
   const {
      config,
      zh,
      isMobile,
      vaultEntries,
      vaultNeverHosts,
      autofillProfiles,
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
   const [pfEditing, setPfEditing] = useState(false);
   const [pfId, setPfId] = useState('');
   const [pfLabel, setPfLabel] = useState('');
   const [pfName, setPfName] = useState('');
   const [pfEmail, setPfEmail] = useState('');
   const [pfPhone, setPfPhone] = useState('');
   const [pfAddr, setPfAddr] = useState('');
   const [pfCity, setPfCity] = useState('');
   const [pfPostal, setPfPostal] = useState('');
   const [pfCountry, setPfCountry] = useState('');
   const clipTimerRef = useRef<number | null>(null);

   const openProfileEditor = (pf?: AutofillProfile) => {
      if (pf) {
         setPfId(pf.id);
         setPfLabel(pf.label || '');
         setPfName(pf.full_name || '');
         setPfEmail(pf.email || '');
         setPfPhone(pf.phone || '');
         setPfAddr(pf.address || '');
         setPfCity(pf.city || '');
         setPfPostal(pf.postal_code || '');
         setPfCountry(pf.country || '');
      } else {
         setPfId('');
         setPfLabel('');
         setPfName('');
         setPfEmail('');
         setPfPhone('');
         setPfAddr('');
         setPfCity('');
         setPfPostal('');
         setPfCountry('');
      }
      setPfEditing(true);
   };

   const saveProfile = () => {
      if (
         !pfName.trim() &&
         !pfEmail.trim() &&
         !pfPhone.trim() &&
         !pfAddr.trim()
      ) {
         showToast(translate(zh, 'settings.passwords.profile_required_hint'));
         return;
      }
      sendIpc({
         type: 'AUTOFILL_PROFILE_UPSERT',
         id: pfId,
         label: pfLabel.trim(),
         full_name: pfName.trim(),
         email: pfEmail.trim(),
         phone: pfPhone.trim(),
         address: pfAddr.trim(),
         city: pfCity.trim(),
         postal_code: pfPostal.trim(),
         country: pfCountry.trim(),
      });
      setPfEditing(false);
   };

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
            translate(zh, 'settings.passwords.origin_and_password_are_required'),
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
      showToast(translate(zh, 'settings.passwords.saved_login_entry'));
   };

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.passwords.passwords_vault')}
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
                     {translate(zh, 'settings.passwords.generate')}
                  </Button>
                  <Button
                     size="sm"
                     variant="primary"
                     onClick={() => openEditor()}
                  >
                     <Plus className="h-3.5 w-3.5" />
                     {translate(zh, 'settings.passwords.add_login')}
                  </Button>
               </>
            }
         />

         <SettingCard className="mb-4">
            <SettingRow
               label={translate(zh, 'settings.privacy.offer_save_passwords')}
            >
               <Switch
                  checked={config.password_autosave !== false}
                  onChange={(v) => updateConfig({ password_autosave: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  translate(zh, 'settings.passwords.biometric_lock_for_password_vault_inprivat')
               }
               hint={
                  translate(zh, 'settings.passwords.require_os_biometric_or_device_pin_verific')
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
            <div className="mt-4 mb-4 flex flex-wrap items-center gap-2 rounded-[10px] border border-(--fnx-accent)/40 bg-(--fnx-panel)/88 p-3.5">
               <Input
                  readOnly
                  value={generatedPassword}
                  placeholder={translate(zh, 'settings.passwords.generating')}
                  className="h-8 min-w-[180px] flex-1 font-mono text-[13px]"
               />
               <Button
                  onClick={() =>
                     sendIpc({
                        type: 'VAULT_GENERATE_PASSWORD',
                        length: 18,
                        symbols: true,
                     })
                  }
               >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {translate(zh, 'settings.passwords.regenerate')}
               </Button>
               <Button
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
                  {translate(zh, 'settings.passwords.copy')}
               </Button>
               <Button
                  variant="ghost"
                  aria-label="Close"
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
            <div className="mt-4 mb-4 space-y-3 rounded-[10px] border border-(--fnx-hairline-hover) bg-(--fnx-panel)/88 p-4">
               <div className="text-[13.5px] font-medium text-(--fnx-fg)">
                  {editId
                     ? translate(zh, 'settings.passwords.edit_login')
                     : translate(zh, 'settings.passwords.add_login_2')}
               </div>
               <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {translate(zh, 'settings.passwords.lbl_website')}
                     </span>
                     <Input
                        value={origin}
                        onChange={(e) => setOrigin(e.target.value)}
                        placeholder="https://github.com"
                        className="h-8 font-mono text-[12px]"
                     />
                  </label>
                  <label className="flex flex-col gap-1">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {translate(zh, 'settings.passwords.lbl_title')}
                     </span>
                     <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={
                           translate(zh, 'settings.passwords.label_optional')
                        }
                        className="h-8 text-[12.5px]"
                     />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {translate(zh, 'settings.passwords.lbl_username')}
                     </span>
                     <Input
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={translate(zh, 'settings.passwords.username_email')}
                        className="h-8 text-[12.5px]"
                     />
                  </label>
                  <div className="flex flex-col gap-1 sm:col-span-2">
                     <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                        {translate(zh, 'settings.passwords.lbl_password')}
                     </span>
                     <div className="flex items-center gap-1.5">
                        <Input
                           type={showFormPass ? 'text' : 'password'}
                           value={password}
                           onChange={(e) => setPassword(e.target.value)}
                           placeholder={translate(zh, 'settings.passwords.password')}
                           className="h-8 flex-1 font-mono text-[12px]"
                        />
                        <Button
                           title={
                              showFormPass
                                 ? translate(zh, 'settings.passwords.hide')
                                 : translate(zh, 'settings.passwords.show')
                           }
                           aria-label={
                              showFormPass
                                 ? translate(zh, 'settings.passwords.hide')
                                 : translate(zh, 'settings.passwords.show')
                           }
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
                           {translate(zh, 'settings.passwords.gen')}
                        </Button>
                     </div>
                  </div>
               </div>
               <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                     {translate(zh, 'settings.passwords.lbl_note')}
                  </span>
                  <Input
                     value={note}
                     onChange={(e) => setNote(e.target.value)}
                     placeholder={translate(zh, 'settings.passwords.note_optional')}
                     className="h-8 text-[12px]"
                  />
               </label>
               <div className="flex justify-end gap-2">
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() => setEditing(false)}
                  >
                     {translate(zh, 'settings.passwords.cancel')}
                  </Button>
                  <Button size="sm" variant="primary" onClick={saveEntry}>
                     {translate(zh, 'settings.passwords.save_login')}
                  </Button>
               </div>
            </div>
         )}

         {/* Search & List */}
         <div className="mb-3 relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-(--fnx-muted)" />
            <Input
               value={query}
               onChange={(e) => setQuery(e.target.value)}
               placeholder={translate(zh, 'settings.passwords.search_saved_logins')}
               className="h-8 pl-8.5 text-[12.5px]"
            />
         </div>

         <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
            {!vaultLoaded ? (
               <div className="py-6 text-center text-[12.5px] text-(--fnx-muted)">
                  {translate(zh, 'settings.passwords.loading_saved_logins')}
               </div>
            ) : filtered.length === 0 ? (
               <div className="py-8 text-center text-[13px] text-(--fnx-muted)">
                  {translate(zh, 'settings.passwords.no_saved_logins_found')}
               </div>
            ) : (
               filtered.map((entry) => {
                  const revealed = Boolean(revealedIds[entry.id]);
                  return (
                     <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3"
                     >
                        <div className="min-w-[200px] flex-1">
                           <div className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                 {entry.title || entry.origin}
                              </span>
                              {entry.title && entry.title !== entry.origin && (
                                 <span className="truncate font-mono text-[11px] text-(--fnx-muted)">
                                    {entry.origin}
                                 </span>
                              )}
                           </div>
                           <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-(--fnx-secondary)">
                              <span className="max-w-full truncate">
                                 {entry.username || '—'}
                              </span>
                              <span className="max-w-full break-all font-mono text-[11.5px] text-(--fnx-muted)">
                                 {revealed
                                    ? entry.password || ''
                                    : '••••••••••••'}
                              </span>
                           </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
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
                                 ? translate(zh, 'settings.passwords.hide')
                                 : translate(zh, 'settings.passwords.show')}
                           </Button>
                           <Button
                              size="sm"
                              variant="ghost"
                              title={translate(zh, 'settings.passwords.copy_username')}
                              onClick={() => {
                                 navigator.clipboard
                                    ?.writeText(entry.username || '')
                                    .catch(() => {});
                                 showToast(
                                    translate(zh, 'settings.passwords.copied_username'),
                                 );
                              }}
                           >
                              <Copy className="h-3 w-3" />
                              {translate(zh, 'settings.passwords.user')}
                           </Button>
                           <Button
                              size="sm"
                              variant="ghost"
                              title={translate(zh, 'settings.passwords.copy_password')}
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
                              <Copy className="h-3 w-3" />
                              {translate(zh, 'settings.passwords.pass')}
                           </Button>
                           <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEditor(entry)}
                           >
                              {translate(zh, 'settings.passwords.edit')}
                           </Button>
                           <ConfirmButton
                              label={translate(zh, 'settings.passwords.del')}
                              variant="ghost"
                              onConfirm={() => {
                                 sendIpc({
                                    type: 'VAULT_DELETE',
                                    id: entry.id,
                                 });
                                 showToast(translate(zh, 'settings.passwords.deleted_login'));
                              }}
                           />
                        </div>
                     </div>
                  );
               })
            )}
         </div>

         {/* Personal Info & Address Autofill (desktop only) */}
         {!isMobile && (
            <>
               <GroupLabel>
                  {translate(zh, 'settings.passwords.autofill_profiles_group')}
               </GroupLabel>
               <SettingCard className="mb-3">
                  <SettingRow
                     label={translate(zh, 'settings.passwords.enable_form_autofill')}
                     hint={translate(
                        zh,
                        'settings.passwords.enable_form_autofill_hint',
                     )}
                  >
                     <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => openProfileEditor()}>
                           <Plus className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.passwords.add_profile')}
                        </Button>
                        <Switch
                           checked={config.general_autofill !== false}
                           onChange={(v) => updateConfig({ general_autofill: v })}
                        />
                     </div>
                  </SettingRow>
               </SettingCard>

               {pfEditing && (
                  <div className="mt-4 mb-4 space-y-2.5 rounded-[10px] border border-(--fnx-accent)/40 bg-(--fnx-panel)/88 p-4">
                     <div className="text-[13px] font-semibold text-(--fnx-fg)">
                        {pfId
                           ? translate(zh, 'settings.passwords.edit_profile')
                           : translate(zh, 'settings.passwords.add_profile')}
                     </div>
                     <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input
                           value={pfLabel}
                           onChange={(e) => setPfLabel(e.target.value)}
                           placeholder={translate(
                              zh,
                              'settings.passwords.pf_label_ph',
                           )}
                        />
                        <Input
                           value={pfName}
                           onChange={(e) => setPfName(e.target.value)}
                           placeholder={translate(
                              zh,
                              'settings.passwords.pf_name_ph',
                           )}
                        />
                        <Input
                           value={pfEmail}
                           onChange={(e) => setPfEmail(e.target.value)}
                           placeholder={translate(
                              zh,
                              'settings.passwords.pf_email_ph',
                           )}
                        />
                        <Input
                           value={pfPhone}
                           onChange={(e) => setPfPhone(e.target.value)}
                           placeholder={translate(
                              zh,
                              'settings.passwords.pf_phone_ph',
                           )}
                        />
                        <Input
                           value={pfAddr}
                           onChange={(e) => setPfAddr(e.target.value)}
                           placeholder={translate(
                              zh,
                              'settings.passwords.pf_addr_ph',
                           )}
                           className="sm:col-span-2"
                        />
                        <Input
                           value={pfCity}
                           onChange={(e) => setPfCity(e.target.value)}
                           placeholder={translate(
                              zh,
                              'settings.passwords.pf_city_ph',
                           )}
                        />
                        <div className="grid grid-cols-2 gap-2">
                           <Input
                              value={pfPostal}
                              onChange={(e) => setPfPostal(e.target.value)}
                              placeholder={translate(
                                 zh,
                                 'settings.passwords.pf_postal_ph',
                              )}
                           />
                           <Input
                              value={pfCountry}
                              onChange={(e) => setPfCountry(e.target.value)}
                              placeholder={translate(
                                 zh,
                                 'settings.passwords.pf_country_ph',
                              )}
                           />
                        </div>
                     </div>
                     <div className="flex justify-end gap-1.5 pt-1">
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() => setPfEditing(false)}
                        >
                           {translate(zh, 'settings.passwords.cancel')}
                        </Button>
                        <Button size="sm" variant="primary" onClick={saveProfile}>
                           {translate(zh, 'settings.passwords.save')}
                        </Button>
                     </div>
                  </div>
               )}

               {autofillProfiles.length > 0 && (
                  <div className="mb-4 divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
                     {autofillProfiles.map((pf) => (
                        <div
                           key={pf.id}
                           className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                           <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                 {pf.label || pf.full_name}
                              </div>
                              <div className="truncate text-[11.5px] text-(--fnx-muted)">
                                 {[pf.full_name, pf.email, pf.phone, pf.address, pf.city]
                                    .filter(Boolean)
                                    .join(' · ')}
                              </div>
                           </div>
                           <div className="flex shrink-0 items-center gap-1">
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() => openProfileEditor(pf)}
                              >
                                 {translate(zh, 'settings.passwords.edit')}
                              </Button>
                              <ConfirmButton
                                 label={translate(zh, 'settings.passwords.del')}
                                 variant="ghost"
                                 onConfirm={() =>
                                    sendIpc({
                                       type: 'AUTOFILL_PROFILE_DELETE',
                                       id: pf.id,
                                    })
                                 }
                              />
                           </div>
                        </div>
                     ))}
                  </div>
               )}
            </>
         )}

         {/* Never-save hosts */}
         {vaultNeverHosts.length > 0 && (
            <>
               <GroupLabel>
                  {translate(zh, 'settings.passwords.never_save_passwords_for_these_sites')}
               </GroupLabel>
               <div className="flex flex-wrap gap-1.5 rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 p-3.5">
                  {vaultNeverHosts.map((host) => (
                     <span
                        key={host}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-(--r-sm) border border-(--fnx-hairline) bg-(--fnx-surface) px-2 py-0.5 font-mono text-[11.5px] text-(--fnx-fg)"
                     >
                        <span className="break-all">{host}</span>
                        <button
                           type="button"
                           onClick={() =>
                              sendIpc({ type: 'VAULT_REMOVE_NEVER_HOST', host })
                           }
                           className="shrink-0 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                        >
                           ×
                        </button>
                     </span>
                  ))}
               </div>
            </>
         )}

         <SectionFooterActions
            rows={[
               {
                  id: 'import_export',
                  label: translate(zh, 'settings.footer.import_export_data'),
                  hint: translate(zh, 'settings.footer.passwords_io_hint'),
                  actions: (
                     <>
                        <Button
                           size="sm"
                           onClick={() =>
                              pickJsonFile((csv) => {
                                 sendIpc({ type: 'VAULT_IMPORT_CSV', csv });
                                 showToast(
                                    translate(
                                       zh,
                                       'settings.passwords.importing_passwords_csv',
                                    ),
                                 );
                              }, '.csv,text/csv,text/plain')
                           }
                        >
                           <Upload className="h-3.5 w-3.5" />
                           {translate(zh, 'settings.passwords.import_csv')}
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
                           {translate(zh, 'settings.passwords.export_csv')}
                        </Button>
                     </>
                  ),
               },
            ]}
         />
      </div>
   );
};
