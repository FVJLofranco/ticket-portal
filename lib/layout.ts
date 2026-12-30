// One page frame for every screen: the same width, side margins and spacing between blocks.
// Pages that scroll wrap it in <div className={SCROLL_PAGE}>; pages that fill the height use it directly.
export const PAGE = "mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 sm:p-6";
export const SCROLL_PAGE = "min-h-0 flex-1 overflow-y-auto";
// Title row: heading (with an optional line below) on the left, actions on the right
export const PAGE_HEADER = "flex shrink-0 flex-wrap items-center justify-between gap-3";
