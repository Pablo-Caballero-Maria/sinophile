import { ButtonLink, EmptyState } from "@/components/ui/UI";

export default function NotFound() {
  return (
    <>
      <EmptyState icon="🧭" title="Página no encontrada">
        Esta página no existe. 迷路了？
      </EmptyState>
      <ButtonLink href="/" full>
        Volver al inicio
      </ButtonLink>
    </>
  );
}
