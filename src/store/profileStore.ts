import { create } from 'zustand'
import { invoke } from '../lib/ipc'
import { triggerToast } from '../lib/toast'
import i18n from '../i18n'
import type { Profile } from '../lib/types'

interface ProfileState {
  profiles: Profile[]
  recoveryProfileIds: string[]
  activeProfileId: string | null

  loadProfiles: () => Promise<boolean>
  activateProfile: (id: string) => Promise<boolean>
  saveProfile: (profile: Profile) => Promise<boolean>
  createProfile: (profile: Partial<Profile>) => Promise<boolean>
  deleteProfile: (id: string) => Promise<boolean>
  renameProfile: (id: string, name: string) => Promise<boolean>
  duplicateProfile: (id: string, name: string) => Promise<boolean>
  reorderProfiles: (ids: string[]) => Promise<boolean>
}

function mutationFailed(action: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`${action}:`, error)
  triggerToast(`${action}: ${message}`, 'error')
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  recoveryProfileIds: [],
  activeProfileId: null,

  loadProfiles: async () => {
    try {
      const res = await invoke<{ profiles: Profile[], active: string, recoveryProfileIds?: string[] }>('ipc_call', { method: 'profile.list' })
      set({
        profiles: res.profiles.map(profile => ({ ...profile, bindings: profile.bindings ?? [], macros: profile.macros ?? [], order: profile.order ?? 0 })),
        recoveryProfileIds: res.recoveryProfileIds ?? [],
        activeProfileId: res.active,
      })
      return true
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.load_failed'), error)
      return false
    }
  },

  activateProfile: async (id) => {
    try {
      await invoke('ipc_call', { method: 'profile.activate', params: { id } })
      set({ activeProfileId: id })
      return true
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.activate_failed'), error)
      return false
    }
  },

  saveProfile: async (profile) => {
    try {
      await invoke('ipc_call', { method: 'profile.save', params: profile })
      const { profiles } = get()
      set({ profiles: profiles.map(item => item.id === profile.id ? profile : item) })
      return true
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.save_failed', { name: profile.name }), error)
      return false
    }
  },

  createProfile: async (partial) => {
    try {
      const newProfile: Profile = {
        id: crypto.randomUUID(),
        name: i18n.t('profiles_menu.new_name'),
        isDefault: false,
        linkedApps: [],
        bindings: [],
        order: 0,
        rules: [],
        macros: [],
        layers: [],
        folders: [],
        ...partial,
      }
      await invoke('ipc_call', { method: 'profile.create', params: newProfile })
      return await get().loadProfiles()
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.create_failed'), error)
      return false
    }
  },

  renameProfile: async (id, name) => {
    try {
      await invoke('ipc_call', { method: 'profile.rename', params: { id, name } })
      return await get().loadProfiles()
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.rename_failed'), error)
      return false
    }
  },

  duplicateProfile: async (id, name) => {
    try {
      await invoke('ipc_call', { method: 'profile.duplicate', params: { id, newId: crypto.randomUUID(), name } })
      return await get().loadProfiles()
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.duplicate_failed'), error)
      return false
    }
  },

  reorderProfiles: async (ids) => {
    try {
      await invoke('ipc_call', { method: 'profile.reorder', params: { ids } })
      return await get().loadProfiles()
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.reorder_failed'), error)
      return false
    }
  },

  deleteProfile: async (id) => {
    const state = get()
    const profile = state.profiles.find(item => item.id === id)

    if (!profile) {
      triggerToast(i18n.t('profiles_menu.delete_not_found'), 'error')
      return false
    }
    if (profile.isDefault) {
      triggerToast(i18n.t('profiles_menu.delete_default'), 'warning')
      return false
    }
    if (state.activeProfileId === id) {
      triggerToast(i18n.t('profiles_menu.delete_active'), 'warning')
      return false
    }

    try {
      await invoke('ipc_call', { method: 'profile.delete', params: { id } })
      return await get().loadProfiles()
    } catch (error) {
      mutationFailed(i18n.t('profiles_menu.delete_failed'), error)
      return false
    }
  },
}))
