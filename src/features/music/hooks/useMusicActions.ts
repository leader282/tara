import { useMutation, useQueryClient } from "@tanstack/react-query";

import { fetchSongPreview, inviteToListen, shareSongOfTheDay } from "@/features/music/api/musicApi";
import { parseYouTubeId } from "@/features/music/logic";
import { MusicActionError, toMusicActionMessage } from "@/lib/errors/musicErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

export function useSongPreview() {
  const mutation = useMutation({
    mutationFn: async (link: string) => {
      const videoId = parseYouTubeId(link);
      if (!videoId) {
        throw new MusicActionError("bad_link");
      }
      return fetchSongPreview(videoId);
    },
  });

  return { ...mutation, friendlyError: mutation.error ? toMusicActionMessage(mutation.error) : null };
}

export function useShareSong() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: shareSongOfTheDay,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.music.all }),
  });

  return { ...mutation, friendlyError: mutation.error ? toMusicActionMessage(mutation.error) : null };
}

export function useInviteToListen() {
  const mutation = useMutation({ mutationFn: inviteToListen });
  return { ...mutation, friendlyError: mutation.error ? toMusicActionMessage(mutation.error) : null };
}
