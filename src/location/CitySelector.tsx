import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { hasGlyphs, PixelText } from "../PixelText";
import { MINUTE } from "../weather/time";
import { CATALOG, type City } from "./city";
import { type SearchOutcome, searchCities } from "./search";

const DEBOUNCE = 350;
const MIN_LENGTH = 3;
/** Longer names would make the pixels too small on a phone. */
const MAX_PIXEL_NAME = 24;
/** Space around the selector, and the height it keeps when the virtual keyboard takes the screen. */
const MARGIN = 8;
const MIN_HEIGHT = 240;

/** The outcome for a query, or undefined while it is too short or still being searched. */
function useCitySearch(query: string) {
  /** Lives as long as the selector is open. Failures stay too, so typing never repeats them. */
  const [outcomes, setOutcomes] = useState<ReadonlyMap<string, SearchOutcome>>(new Map());
  const outcome = outcomes.get(query);
  const due = [...query].length >= MIN_LENGTH && !outcome;

  useEffect(() => {
    if (!due) return;
    const controller = new AbortController();
    let wanted = true;
    const timer = setTimeout(async () => {
      const result = await searchCities(query, controller);
      if (wanted) setOutcomes((previous) => new Map(previous).set(query, result));
    }, DEBOUNCE);
    return () => {
      wanted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, due]);

  const retry = () => setOutcomes((previous) => new Map([...previous].filter(([key]) => key !== query)));
  return { outcome, searching: due, retry };
}

function statusText(outcome: SearchOutcome | undefined, searching: boolean) {
  if (searching) return "Buscando cidades…";
  if (!outcome) return "Digite ao menos 3 letras para buscar outras cidades";
  if ("failed" in outcome) return "Busca indisponível agora. Use as cidades iniciais.";
  if ("limitedUntil" in outcome) {
    const minutes = Math.max(1, Math.ceil((outcome.limitedUntil - Date.now()) / MINUTE));
    return `Limite de consultas atingido. Tente em cerca de ${minutes} min.`;
  }
  const { length } = outcome.cities;
  if (length === 0) return "Nenhuma cidade encontrada";
  return length === 1 ? "1 cidade encontrada" : `${length} cidades encontradas`;
}

interface Props {
  city: City;
  onSelect: (city: City) => void;
}

/** What is inside the dialog. It is mounted on every opening, so each one starts clean. */
function Choices({ city: current, onSelect, onClose }: Props & { onClose: () => void }) {
  const [term, setTerm] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { outcome, searching, retry } = useCitySearch(term.trim());

  const option = (city: City, detailed: boolean) => {
    const place = [city.region, city.country].filter(Boolean).join(" · ");
    return (
      <li key={city.id}>
        <button type="button" aria-current={city.id === current.id || undefined} onClick={() => onSelect(city)}>
          <span className="option-name" dir="auto">
            {city.name}
          </span>
          {detailed && place && (
            <span className="option-place" dir="auto">
              {place}
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <div className="choices">
      <div className="search">
        <input
          ref={input}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={100}
          aria-label="Buscar cidade"
          placeholder="Buscar cidade (mín. 3 letras)"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
        />
        <button type="button" aria-label="Fechar" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="search-status" role="status">
        {statusText(outcome, searching)}
      </p>
      <div className="choices-body">
        {outcome && !("cities" in outcome) && (
          <button
            type="button"
            className="retry"
            onClick={() => {
              // This button is about to disappear; the focus must not go with it.
              input.current!.focus();
              retry();
            }}
          >
            Tentar de novo
          </button>
        )}
        {outcome && "cities" in outcome && outcome.cities.length > 0 && (
          <ul className="results" aria-label="Resultados da busca">
            {outcome.cities.map((city) => option(city, true))}
          </ul>
        )}
        <h2 id="catalog-title">Cidades iniciais (offline)</h2>
        <ul className="catalog" aria-labelledby="catalog-title">
          {CATALOG.map((city) => option(city, false))}
        </ul>
        <p className="credit">
          Dados geográficos:{" "}
          <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">
            GeoNames
          </a>{" "}
          via{" "}
          <a href="https://open-meteo.com/en/docs/geocoding-api" target="_blank" rel="noopener noreferrer">
            Open-Meteo
          </a>{" "}
          ·{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.pt-br" target="_blank" rel="noopener noreferrer">
            CC BY 4.0
          </a>
        </p>
      </div>
    </div>
  );
}

/** The city name in the header, which opens a small dialog to choose another one. */
export function CitySelector({ city, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  /** A text selection dragged out of the field also ends in a click on the dialog. */
  const pressedOutside = useRef(false);
  const close = () => {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus();
  };

  const show = () => {
    // Safari only opens the virtual keyboard when the focus happens inside the tap itself.
    flushSync(() => setOpen(true));
    dialog.current!.showModal();
    dialog.current!.querySelector("input")!.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const view = window.visualViewport;
    // Below the name, within what the virtual keyboard leaves visible.
    const place = () => {
      const start = view?.offsetTop ?? 0;
      const end = start + (view?.height ?? window.innerHeight) - MARGIN;
      const below = trigger.current!.getBoundingClientRect().bottom + 4;
      const top = Math.max(start + MARGIN, Math.min(below, end - MIN_HEIGHT));
      dialog.current!.style.setProperty("--top", `${top}px`);
      dialog.current!.style.setProperty("--room", `${end - top}px`);
    };
    place();
    window.addEventListener("resize", place);
    view?.addEventListener("resize", place);
    view?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      view?.removeEventListener("resize", place);
      view?.removeEventListener("scroll", place);
    };
  }, [open]);

  return (
    <>
      <h1>
        <button
          ref={trigger}
          type="button"
          className="city-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${city.name}, trocar de cidade`}
          onClick={show}
        >
          {city.name.length <= MAX_PIXEL_NAME && hasGlyphs(city.name) ? (
            <PixelText className="city" text={city.name} />
          ) : (
            <span className={city.name.length > 40 ? "city-name long" : "city-name"} dir="auto">
              {city.name}
            </span>
          )}
          <svg className="pixel-text city-arrow" viewBox="0 0 5 3" aria-hidden="true">
            <path d="M0 0h5v1h-5zM1 1h3v1h-3zM2 2h1v1h-1z" className="pixel-outline" />
            <path d="M0 0h5v1h-5zM1 1h3v1h-3zM2 2h1v1h-1z" />
          </svg>
        </button>
      </h1>
      {open && (
        <dialog
          ref={dialog}
          className="selector"
          aria-label="Escolher cidade"
          // Escape closes it natively. The event comes late, when the selector may be open again.
          onClose={(event) => {
            if (event.currentTarget === dialog.current && !event.currentTarget.open) close();
          }}
          onPointerDown={(event) => {
            pressedOutside.current = event.target === event.currentTarget;
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget && pressedOutside.current) close();
          }}
        >
          <Choices
            city={city}
            onClose={close}
            onSelect={(chosen) => {
              onSelect(chosen);
              close();
            }}
          />
        </dialog>
      )}
    </>
  );
}
