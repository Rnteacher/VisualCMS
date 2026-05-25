import type { ImageWidgetProps } from "@/lib/grid-cms/schema";

const aspectRatioClasses: Record<ImageWidgetProps["aspectRatio"], string> = {
  auto: "",
  "1/1": "aspect-square",
  "4/3": "aspect-[4/3]",
  "16/9": "aspect-video",
  "3/2": "aspect-[3/2]",
};

export function ImageWidget({ props }: { props: ImageWidgetProps }) {
  if (!props.src) return null;

  return (
    <figure>
      <div
        className={`overflow-hidden rounded-lg ${aspectRatioClasses[props.aspectRatio]}`}
        style={{ backgroundColor: "var(--cms-color-surface, #f5f5f5)" }}
      >
        <img
          src={props.src}
          alt={props.alt}
          className={`h-full w-full ${props.objectFit === "contain" ? "object-contain" : "object-cover"}`}
        />
      </div>
      {props.caption ? (
        <figcaption
          className="mt-2 text-sm leading-6"
          style={{
            color: "var(--cms-color-muted-text, var(--cms-color-muted, #64748b))",
          }}
        >
          {props.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
