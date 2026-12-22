import Img from "@/components/common/Img";

interface TripperProfileReviewMediaProps {
  /** Shown under the file and read as its description. */
  caption: string;
  kind: "photo" | "video";
  url: string;
}

/** An uploaded photo or video, uncropped, so the admin sees all of it. */
export function TripperProfileReviewMedia({ caption, kind, url }: TripperProfileReviewMediaProps) {
  return (
    <figure className="flex flex-col gap-2" data-component="TripperProfileReviewMedia">
      {kind === "photo" ? (
        <Img
          alt={caption}
          className="h-56 w-full rounded-lg bg-neutral-100 object-contain"
          height={448}
          sizes="(min-width: 768px) 33vw, 100vw"
          src={url}
          width={600}
        />
      ) : (
        <video
          aria-label={caption}
          className="h-56 w-full rounded-lg bg-neutral-100"
          controls
          playsInline
          preload="metadata"
          src={url}
        />
      )}
      <figcaption className="break-words text-sm text-neutral-600">{caption}</figcaption>
    </figure>
  );
}
