const paths = {
  chat: "M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2h-8l-6 4v-4a2 2 0 01-2-2V6a2 2 0 012-2ZM7 9h10M7 13h6",
  search: "M16 16l5 5M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0",
  write: "M4 16L16.5 3.5a2.83 2.83 0 014 4L8 20l-5 1zM14 6l4 4M13 21h8",
  fire: "M12 22c-5 0-9-3-9-8 0-3 1.5-5 4-7 0 3 1 4 2 4 3-2 4-6 2-10 6 3 9 8 9 13 0 5-3 8-8 8zM9 21c-2-3 2-5 3-7 1 2 5 4 3 7",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  next: "M9 6l6 6-6 6",
  refresh: "M20 10a8 8 0 10-1 7m1-13v6h-6",
  bookmark: "M5 3h14v18l-7-4-7 4Z",
  menu: "M3 6h18M3 12h18M3 18h18",
  book: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14",
  chip: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
};

export default function Glyph({ name, size = 18, className = "" }: { name: keyof typeof paths; size?: number; className?: string }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={"shrink-0 " + className}
    fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
