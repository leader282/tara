import { z } from "zod";

import type { SongPick, SongPreview } from "@/features/music/types";
import { MusicActionError, toMusicActionError } from "@/lib/errors/musicErrorMessages";
import { supabase } from "@/lib/supabase/client";

const songPickRowsSchema = z.array(
  z.object({
    id: z.string(),
    user_id: z.string(),
    picked_on: z.string(),
    video_id: z.string(),
    title: z.string(),
    channel: z.string().nullable(),
    note: z.string().nullable(),
    created_at: z.string(),
  })
);

const oembedSchema = z.object({
  title: z.string().min(1),
  author_name: z.string().optional(),
});

export async function listSongPicks(coupleId: string): Promise<SongPick[]> {
  try {
    const { data, error } = await supabase
      .from("song_picks")
      .select("id, user_id, picked_on, video_id, title, channel, note, created_at")
      .eq("couple_id", coupleId)
      .order("picked_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60);

    if (error) {
      throw toMusicActionError(error);
    }

    return songPickRowsSchema.parse(data ?? []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      pickedOn: row.picked_on,
      videoId: row.video_id,
      title: row.title,
      channel: row.channel,
      note: row.note,
      createdAt: row.created_at,
    }));
  } catch (error) {
    throw toMusicActionError(error);
  }
}

/** YouTube's public oEmbed endpoint gives the title and channel without an API key. */
export async function fetchSongPreview(videoId: string): Promise<SongPreview> {
  let response: Response;
  try {
    const target = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    response = await fetch(`https://www.youtube.com/oembed?url=${target}&format=json`);
  } catch {
    throw new MusicActionError("network_error");
  }

  if (!response.ok) {
    throw new MusicActionError("bad_link");
  }

  const parsed = oembedSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new MusicActionError("bad_link");
  }

  return {
    videoId,
    title: parsed.data.title.trim().slice(0, 150),
    channel: parsed.data.author_name?.trim().slice(0, 100) || null,
  };
}

export async function shareSongOfTheDay(input: SongPreview & { note: string | null }): Promise<string> {
  try {
    const { data, error } = await supabase.rpc("share_song_of_the_day", {
      p_video_id: input.videoId,
      p_title: input.title,
      p_channel: input.channel ?? undefined,
      p_note: input.note?.trim() || undefined,
    });

    if (error) {
      throw toMusicActionError(error);
    }

    return data;
  } catch (error) {
    throw toMusicActionError(error);
  }
}

export async function inviteToListen(title: string | null): Promise<string> {
  try {
    const { data, error } = await supabase.rpc("invite_partner_to_listen", {
      p_title: title ?? undefined,
    });

    if (error) {
      throw toMusicActionError(error);
    }

    return data;
  } catch (error) {
    throw toMusicActionError(error);
  }
}
