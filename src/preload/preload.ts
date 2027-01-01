import { contextBridge, ipcRenderer } from 'electron';
import type { LedgerApi } from '../shared/types';

const invoke = <T>(channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args) as Promise<T>;
const api: LedgerApi = {
  guide:{onChange:listener=>{const notify=()=>listener();ipcRenderer.on('guide:changed',notify);return ()=>{ipcRenderer.removeListener('guide:changed',notify)}},setup:()=>invoke('guide:setup'),save:state=>invoke('guide:save',state),progress:()=>invoke('guide:progress'),step:(id,index)=>invoke('guide:step',id,index)},
  exchangeRates: { list: (id) => invoke('exchange-rates:list', id), setManual: (id, rate) => invoke('exchange-rates:set-manual', id, rate), removeManual: (id, rate) => invoke('exchange-rates:remove-manual', id, rate), refresh: (id, base, automatic) => invoke('exchange-rates:refresh', id, base, automatic), automatic:id=>invoke('exchange-rates:automatic',id), setAutomatic:(id,enabled)=>invoke('exchange-rates:set-automatic',id,enabled), historical: (id, base, quote, date) => invoke('exchange-rates:historical', id, base, quote, date) },
  system: {
    status: () => invoke('system:status'),
    isMaximized: () => invoke('system:is-maximized'),
    onMaximizedChange: (listener) => {
      const receive = (_event: Electron.IpcRendererEvent, maximized: unknown) => {
        if (typeof maximized === 'boolean') listener(maximized);
      };
      ipcRenderer.on('system:maximized-changed', receive);
      return () => { ipcRenderer.removeListener('system:maximized-changed', receive); };
    },
    minimize: () => invoke('system:minimize'),
    toggleMaximize: () => invoke('system:toggle-maximize'),
    close: () => invoke('system:close'),
  },
  workspaces: { list: () => invoke('workspaces:list'), create: (input) => invoke('workspaces:create', input), reset:id=>invoke("workspaces:reset",id),activate:id=>invoke('workspaces:activate',id), purpose:(id,purpose)=>invoke('workspaces:purpose',id,purpose), createDemo: options => invoke('workspaces:create-demo',options), isDemo: (id) => invoke('workspaces:is-demo', id), removeDemo: (id) => invoke('workspaces:remove-demo', id) },
  accounts: { list: (workspaceId, includeArchived) => invoke('accounts:list', workspaceId, includeArchived), create: (input) => invoke('accounts:create', input), update: (id, input) => invoke('accounts:update', id, input), adjustBalance: (id, input) => invoke('accounts:adjust-balance', id, input), archive: (id, value) => invoke('accounts:archive', id, value), delete: (id) => invoke('accounts:delete', id), detail: (id) => invoke('accounts:detail', id) },
  categories: { list: (workspaceId, includeArchived) => invoke('categories:list', workspaceId, includeArchived), create: (input) => invoke('categories:create', input), update: (id, input) => invoke('categories:update', id, input), archive: (id, value) => invoke('categories:archive', id, value), delete: (id) => invoke('categories:delete', id) },
  contacts: { list: (workspaceId) => invoke('contacts:list', workspaceId), create: (input) => invoke('contacts:create', input) },
  taxes: { list: (workspaceId) => invoke('taxes:list', workspaceId), create: (input) => invoke('taxes:create', input) },
  transactions: { milestoneCount: (workspaceId) => invoke('transactions:milestone-count', workspaceId), recordingTimes: (workspaceId) => invoke('transactions:recording-times', workspaceId), list: (workspaceId, filters) => invoke('transactions:list', workspaceId, filters), create: (input) => invoke('transactions:create', input), replace: (id, input) => invoke('transactions:replace', id, input), remove: (id, note) => invoke('transactions:remove', id, note), restore: (id) => invoke('transactions:restore', id), reconcile: (id, value) => invoke('transactions:reconcile', id, value) },
  documents: { lines: (workspaceId, id) => invoke('documents:lines', workspaceId, id), list: (workspaceId, kind) => invoke('documents:list', workspaceId, kind), create: (input) => invoke('documents:create', input), pay: (id, accountId, date) => invoke('documents:pay', id, accountId, date) },
  recurring: { list: (workspaceId) => invoke('recurring:list', workspaceId), create: (input) => invoke('recurring:create', input), post: (id) => invoke('recurring:post', id), skip: (id) => invoke('recurring:skip', id) },
  budgets: { list: (workspaceId) => invoke('budgets:list', workspaceId), upsert: (input) => invoke('budgets:upsert', input) },
  reports: { generate: (workspaceId, type, from, to,manual,currency) => invoke('reports:generate', workspaceId, type, from, to,manual,currency), dashboard: (workspaceId, from, to) => invoke('reports:dashboard', workspaceId, from, to), export: (workspaceId, reportId, format) => invoke('reports:export', workspaceId, reportId, format) },
  audit: { list: (workspaceId) => invoke('audit:list', workspaceId) },
  cloud: {
    status: () => invoke('cloud:status'),
    checkout: (action) => invoke('cloud:checkout',action),
    signIn: () => invoke('cloud:sign-in'),
    signOut: () => invoke('cloud:sign-out'),
    deleteAccount: () => invoke('cloud:delete-account'),
    vaults: () => invoke('cloud:vaults'),
    backups: (vault) => invoke('cloud:backups', vault),
    prepare: (password) => invoke('cloud:prepare', password),
    upload: (vault) => invoke('cloud:upload', vault),
    restore: (vault, backup, credential) => invoke('cloud:restore', vault, backup, credential),
  },
  backup: { create: () => invoke('backup:create'), restore: () => invoke('backup:restore') },
  preferences: { theme: () => invoke('preferences:theme'), setTheme: (theme) => invoke('preferences:set-theme', theme) },
  attachments: { add: (workspaceId, journalId) => invoke('attachments:add', workspaceId, journalId), select: () => invoke('attachments:select'), addSelected: (workspaceId,journalId,path) => invoke('attachments:add-selected',workspaceId,journalId,path), list: (journalId) => invoke('attachments:list', journalId), open: (id) => invoke('attachments:open', id) },
  auth: { status: () => invoke('auth:status'), setupPin: (pin) => invoke('auth:setup-pin', pin), unlockPin: (pin) => invoke('auth:unlock-pin', pin), lock: () => invoke('auth:lock'), helloCapability: () => invoke('auth:hello-capability'), registrationOptions: () => invoke('auth:registration-options'), verifyRegistration: (response) => invoke('auth:verify-registration', response), authenticationOptions: () => invoke('auth:authentication-options'), verifyAuthentication: (response) => invoke('auth:verify-authentication', response), removeHello: (pin) => invoke('auth:remove-hello', pin) },
};
contextBridge.exposeInMainWorld('ledgerApi', api);
