import Link from "@/components/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Esta página no existe</h1>
      <p className="mt-2 text-sm text-muted">El enlace está mal escrito o la página cambió de lugar.</p>
      <Link href="/" className="btn btn-primary mt-5">
        Ir al panel
      </Link>
    </div>
  );
}
