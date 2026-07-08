import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ProfileState {
  username: string;
  avatarUrl: string;
  setUsername: (username: string) => void;
  setAvatarUrl: (url: string) => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      username: '',
      avatarUrl: '',
      setUsername: (username) => set({ username }),
      setAvatarUrl: (url) => set({ avatarUrl: url }),
    }),
    {
      name: 'popsauce-profile',
    }
  )
);
