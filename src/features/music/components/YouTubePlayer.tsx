import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import { z } from "zod";

// YouTube refuses embeds without a referrer, so the page is given a real https origin.
const PLAYER_ORIGIN = "https://tara-invite.vercel.app";

export type PlayerStatus = "loading" | "playing" | "paused" | "buffering" | "ended";

export type YouTubePlayerHandle = {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  load: (videoId: string, seconds: number, autoplay: boolean) => void;
};

type YouTubePlayerProps = {
  initialVideoId: string;
  style?: StyleProp<ViewStyle>;
  /** Called with the video the player started with. */
  onReady?: (videoId: string) => void;
  onStatus?: (status: PlayerStatus, seconds: number) => void;
  onTime?: (seconds: number, duration: number) => void;
  onError?: (code: number) => void;
};

const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("time"), time: z.number(), duration: z.number() }),
  z.object({ type: z.literal("state"), state: z.number(), time: z.number() }),
  z.object({ type: z.literal("error"), code: z.number() }),
]);

const STATES: Record<number, PlayerStatus> = {
  [-1]: "loading",
  0: "ended",
  1: "playing",
  2: "paused",
  3: "buffering",
  5: "paused",
};

function playerHtml(videoId: string) {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}#player{position:absolute;top:0;left:0;width:100%;height:100%}</style>
</head><body><div id="player"></div>
<script>
var player;
function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
function onYouTubeIframeAPIReady(){
  player=new YT.Player('player',{width:'100%',height:'100%',videoId:${JSON.stringify(videoId)},
    playerVars:{playsinline:1,controls:0,rel:0,fs:0,disablekb:1,iv_load_policy:3,origin:${JSON.stringify(PLAYER_ORIGIN)}},
    events:{
      onReady:function(){send({type:'ready'});setInterval(function(){
        if(player&&player.getCurrentTime){send({type:'time',time:player.getCurrentTime()||0,duration:player.getDuration()||0});}
      },500);},
      onStateChange:function(e){send({type:'state',state:e.data,time:player.getCurrentTime()||0});},
      onError:function(e){send({type:'error',code:Number(e.data)||0});}
    }});
}
window.taraCommand=function(c){
  if(!player||!player.seekTo){return;}
  if(c.kind==='play'){player.playVideo();}
  else if(c.kind==='pause'){player.pauseVideo();}
  else if(c.kind==='seek'){player.seekTo(c.seconds,true);}
  else if(c.kind==='load'){
    if(c.autoplay){player.loadVideoById({videoId:c.videoId,startSeconds:c.seconds});}
    else{player.cueVideoById({videoId:c.videoId,startSeconds:c.seconds});}
  }
};
var tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);
</script></body></html>`;
}

// Runs in every frame, the YouTube one included, so the player never sees the page as hidden when
// the screen turns off or Tara goes to the background.
const KEEP_PAGE_VISIBLE = `(function(){
  try {
    var define=function(name,value){Object.defineProperty(document,name,{configurable:true,get:function(){return value;}});};
    define('hidden',false);define('webkitHidden',false);
    define('visibilityState','visible');define('webkitVisibilityState','visible');
    var swallow=function(e){e.stopImmediatePropagation();};
    ['visibilitychange','webkitvisibilitychange'].forEach(function(type){
      window.addEventListener(type,swallow,true);document.addEventListener(type,swallow,true);
    });
  } catch (e) {}
})();true;`;

/**
 * The official YouTube IFrame player in a WebView, with its own controls hidden so every play,
 * pause and seek goes through Tara (and so through the partner's phone too).
 */
export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer(
  { initialVideoId, style, onReady, onStatus, onTime, onError },
  ref
) {
  const webViewRef = useRef<WebView>(null);
  // The page is built once; later songs are loaded into the same player.
  const [html] = useState(() => playerHtml(initialVideoId));

  useImperativeHandle(ref, () => {
    const command = (payload: Record<string, unknown>) =>
      webViewRef.current?.injectJavaScript(`window.taraCommand(${JSON.stringify(payload)});true;`);
    return {
      play: () => command({ kind: "play" }),
      pause: () => command({ kind: "pause" }),
      seekTo: (seconds) => command({ kind: "seek", seconds }),
      load: (videoId, seconds, autoplay) => command({ kind: "load", videoId, seconds, autoplay }),
    };
  }, []);

  const handleMessage = (event: WebViewMessageEvent) => {
    let data: unknown;
    try {
      data = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    const parsed = messageSchema.safeParse(data);
    if (!parsed.success) {
      return;
    }
    const message = parsed.data;
    if (message.type === "ready") {
      onReady?.(initialVideoId);
    } else if (message.type === "time") {
      onTime?.(message.time, message.duration);
    } else if (message.type === "state") {
      onStatus?.(STATES[message.state] ?? "loading", message.time);
    } else {
      onError?.(message.code);
    }
  };

  return (
    <View style={[styles.frame, style]}>
      <WebView
        allowsInlineMediaPlayback
        injectedJavaScriptBeforeContentLoaded={KEEP_PAGE_VISIBLE}
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
        javaScriptEnabled
        mediaPlaybackRequiresUserAction={false}
        onMessage={handleMessage}
        originWhitelist={["*"]}
        ref={webViewRef}
        scrollEnabled={false}
        source={{ html, baseUrl: PLAYER_ORIGIN }}
        style={styles.webView}
      />
      {/* Taps go to Tara's controls, not YouTube's, so both phones stay in step. */}
      <View style={StyleSheet.absoluteFill} />
    </View>
  );
});

const styles = StyleSheet.create({
  frame: {
    aspectRatio: 16 / 9,
    backgroundColor: "#000",
    overflow: "hidden",
    width: "100%",
  },
  webView: {
    backgroundColor: "#000",
    flex: 1,
  },
});
