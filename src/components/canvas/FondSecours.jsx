// Fond de secours sans WebGL : un trou noir évoqué en CSS (ombre ronde cerclée
// de l'anneau de photons, disque en ellipse, arc de l'arrière du disque,
// étoiles). Tout le site reste lisible et utilisable par-dessus.
export default function FondSecours() {
  return (
    <div className="fond-secours" aria-hidden="true">
      <div className="fond-secours__etoiles" />
      <div className="fond-secours__trou">
        <div className="fond-secours__disque" />
        <div className="fond-secours__arc" />
        <div className="fond-secours__ombre" />
        <div className="fond-secours__avant" />
      </div>
    </div>
  );
}
