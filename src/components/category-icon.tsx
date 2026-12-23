import { categoryEmoji } from "@/lib/category-emoji";

/** Emoji de la categoría sobre un fondo de su color. */
export function CategoryIcon({
  name,
  color,
  size = "sm",
}: {
  name: string;
  color: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center border leading-none ${
        size === "md" ? "size-9 rounded-xl text-[17px]" : "size-6 rounded-lg text-[13px]"
      }`}
      style={{ borderColor: `${color}55`, backgroundColor: `${color}1f` }}
    >
      {categoryEmoji(name)}
    </span>
  );
}
