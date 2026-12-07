import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import TripperSearchModal from "@/components/tripper/TripperSearchModal";

const params = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next/navigation", () => ({ useParams: () => params }));
vi.mock("@/components/common/LocalizedLink", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

const trippers = [
  { id: "1", name: "Ana", tripperSlug: "ana", avatarUrl: null, bio: null },
];

function render(locale: string) {
  params.locale = locale;
  return renderToStaticMarkup(
    <TripperSearchModal onClose={() => {}} open trippers={trippers} />,
  );
}

describe("TripperSearchModal copy", () => {
  it("renders English copy on the English site", () => {
    const html = render("en");
    expect(html).toContain("Find your Tripper");
    expect(html).toContain('placeholder="Type a name..."');
    expect(html).toContain('aria-label="Search trippers by name"');
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain("View profile →");
    expect(html).not.toMatch(/Busca|Escribe|Cerrar|Ver perfil/);
  });

  it("keeps the Spanish copy on the Spanish site", () => {
    const html = render("es");
    expect(html).toContain("Busca tu Tripper");
    expect(html).toContain('placeholder="Escribe un nombre..."');
    expect(html).toContain('aria-label="Cerrar"');
    expect(html).toContain("Ver perfil →");
  });
});
