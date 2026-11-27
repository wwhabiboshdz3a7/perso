// Fond de secours sans WebGL : une supernova évoquée en CSS (dégradés, anneau,
// poussière d'étoiles). Tout le site reste lisible et utilisable par-dessus.
export default function FondSecours() {
  return (
    <div className="fond-secours" aria-hidden="true">
      <div className="fond-secours__poussiere" />
      <div className="fond-secours__astre">
        <div className="fond-secours__lueur" />
        <div className="fond-secours__anneau" />
        <div className="fond-secours__noyau" />
      </div>
    </div>
  );
}
