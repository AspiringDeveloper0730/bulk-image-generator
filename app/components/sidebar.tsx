"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const menuItems = [
  { label: "Product Onboarding", href: "/product-onboarding" },
  { label: "Prompt Library", href: "/prompt-library" },
  { label: "Model Pic Generator", href: "/model-pic-generator" },
  { label: "Gallery Review", href: "/gallery-review" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-[280px] bg-[#031a46] text-white">
      <div className="border-b border-white/10 px-5 py-7">
        <h2 className="text-[46px] font-semibold leading-none tracking-tight">
          Everdries
        </h2>
      </div>
      <nav className="px-3 py-6">
        <ul className="space-y-3 text-[16px]">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`block rounded-2xl px-4 py-3 transition-colors ${
                    isActive ? "bg-[#1a2e57]" : "hover:bg-[#1a2e57]/50"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
