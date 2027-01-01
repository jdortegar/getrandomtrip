import Img from "@/components/common/Img";
import { Button } from "@/components/ui/Button";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { getMediaEmbedUrl, getMediaFormat } from "@/lib/helpers/tripperPublicProfile";
import { cn } from "@/lib/utils";
import type { TripperPublicProfileDict } from "@/lib/types/dictionary";
import type { TripperProfileMediaFormat, TripperProfileMediaItem } from "@/types/tripper";

interface TripperProfileMediaPlayerProps {
  copy: TripperPublicProfileDict["media"];
  item: TripperProfileMediaItem;
}

const FRAME_CLASSES: Record<TripperProfileMediaFormat, string> = {
  landscape: "aspect-video w-full shrink-0",
  portrait: "h-[min(68dvh,720px)] w-full shrink-0",
  post: "h-[min(68dvh,760px)] w-full shrink-0",
  upload: "max-h-[68dvh] w-full shrink-0",
};

/** The piece itself: the provider's own player, or our video. Mount it only once the visitor asks for it. */
export function TripperProfileMediaPlayer({ copy, item }: TripperProfileMediaPlayerProps) {
  const embedUrl = getMediaEmbedUrl(item);
  const format = getMediaFormat(item);
  const provider = copy.providers[item.provider];

  if (item.provider === "upload") {
    return (
      <video
        autoPlay
        className={cn("bg-ink", FRAME_CLASSES[format])}
        controls
        data-component="TripperProfileMediaPlayer"
        playsInline
        poster={item.posterUrl || undefined}
        src={item.url}
      />
    );
  }

  if (!embedUrl) {
    return (
      <div className="relative flex aspect-video w-full items-center justify-center bg-ink" data-component="TripperProfileMediaPlayer">
        {item.posterUrl ? (
          <Img alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" sizes="448px" src={item.posterUrl} />
        ) : null}
        <Button asChild className="relative">
          <a href={item.url} rel="noopener noreferrer" target="_blank">
            {copy.openProfile}
          </a>
        </Button>
      </div>
    );
  }

  return (
    <iframe
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      className={cn("border-0", format === "post" ? "bg-white" : "bg-ink", FRAME_CLASSES[format])}
      data-component="TripperProfileMediaPlayer"
      referrerPolicy="strict-origin-when-cross-origin"
      src={embedUrl}
      title={interpolateTemplate(copy.playerTitle, { provider, title: item.title.trim() || provider })}
    />
  );
}
