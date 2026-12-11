"""Compara a busca lexical com a extração experimental de pedidos explícitos."""

import argparse
import csv
import json
import re
import unicodedata

from avaliar_busca import HERE, load_inputs, metrics, search
from busca import tokens

REQUEST = re.compile(r"\b(?:gostaria de ver|preciso de|quero|mostre)\s+(.+)")
DESCRIPTIVE_HEADS = {"animal", "astro", "bicho", "coisa", "fruta", "lugar", "planta", "ponto"}

ADJECTIVES = {"bela", "belo", "bonita", "bonito", "enorme", "grande", "pequena", "pequeno"}
ARTICLES = {"a", "as", "o", "os", "um", "uma", "uns", "umas"}
PREPOSITIONS = {"de", "da", "do", "das", "dos"}
COMPOUND_LINKS = PREPOSITIONS | {"-", "‐", "‑"}
MATERIALS = {
    "arame", "biscuit", "borracha", "ceramica", "eva", "feltro", "isopor",
    "massinha", "papel", "papelao", "plastico", "porcelana", "resina", "tecido",
}
IMITATION_VERBS = {"desenhado", "esculpido", "feito", "moldado"}
IMITATION_LINKS = PREPOSITIONS | {"com", "em"}
NATURAL_COMPONENTS = {
    "abacaxi": {"fibras"},
    "arvore": {"madeira"},
    "concha": {"carbonato"},
    "folha": {"celulose"},
    "laranja": {"polpa"},
    "lua": {"rocha", "rochas"},
    "planeta": {"gelo", "rocha", "rochas"},
    "praia": {"areia", "concha", "conchas", "fragmentos", "pedras"},
}
QUALIFIED_COMPONENTS = {
    "concha": {"carbonato": "calcio"},
    "praia": {"fragmentos": "coral"},
}
CONTEXT_BOUNDARIES = {"ao", "perto", "em", "na", "nas", "no", "nos", ",", ";", ".", "!", "?"}


def requested_phrase(query):
    # Mantém as palavras de ligação até encontrar a expressão de pedido.
    plain = "".join(char for char in unicodedata.normalize("NFD", query.casefold())
                    if not unicodedata.combining(char))
    match = REQUEST.search(plain)
    return match[1] if match else None


def requested_terms(query):
    phrase = requested_phrase(query)
    return None if phrase is None else tokens(phrase)


def supports_complement(word, remainder, editorial):
    if len(remainder) < 2 or remainder[0] not in PREPOSITIONS:
        return False
    fields = [word["alt"], editorial.get(word["id"], "")]
    fields.extend(item["alt"] for item in word.get("pedagogy", {}).get("presentations", [])
                  if item.get("alt"))
    return remainder[1] in tokens(" ".join(fields))


def supports_composition(component, card, *, qualified=False):
    if not component or component[0] not in NATURAL_COMPONENTS.get(card, ()):
        return False
    if not qualified:
        return True
    expected = QUALIFIED_COMPONENTS.get(card, {}).get(component[0])
    tail = component[1:]
    if expected is not None:
        if tail[:2] != ["de", expected]:
            return False
        tail = tail[2:]
    return not (tail and tail[0] in PREPOSITIONS)


def mentions_material(remainder, *, constructions=False, card=None, qualified=False):
    for index, (current, following) in enumerate(zip(remainder, remainder[1:])):
        if current in CONTEXT_BOUNDARIES:
            break
        if constructions:
            # As flexões desta lista seguem o padrão -o, -a, -os e -as.
            verb = current.rstrip("s")
            if verb.endswith("a"):
                verb = verb[:-1] + "o"
            if verb in IMITATION_VERBS and following in IMITATION_LINKS:
                if (verb == "feito" and following in PREPOSITIONS and supports_composition(
                    remainder[index + 2:], card, qualified=qualified,
                )):
                    continue
                return True
            if current in PREPOSITIONS and following == "brinquedo":
                return True
        if current in PREPOSITIONS and following in MATERIALS:
            return True
    return False


def retrieve_with_modifiers(
    words, phrase, editorial, *, descriptive=False, materials=False, constructions=False, composition=False, qualified=False,
):
    parts = re.findall(r"[a-z0-9]+|[-‐‑]|[^\w\s]", phrase)
    start = next((index for index, part in enumerate(parts)
                  if part not in ARTICLES | ADJECTIVES), len(parts))
    terms = parts[start:]
    if not terms:
        return []
    names = sorted(((tokens(word["text"]), word) for word in words),
                   key=lambda item: -len(item[0]))
    for name, word in names:
        if terms[:len(name)] == name:
            remainder = terms[len(name):]
            if remainder and remainder[0] in COMPOUND_LINKS:
                if not descriptive or not supports_complement(word, remainder, editorial):
                    return []
            if materials and mentions_material(
                remainder, constructions=constructions, card=word["id"] if composition else None,
                qualified=qualified,
            ):
                return []
            return [word["id"]]
    if terms[0] in DESCRIPTIVE_HEADS:
        return retrieve(words, " ".join(terms), editorial)
    return []


def retrieve(words, query, editorial, *, structured=False):
    request = requested_terms(query) if structured else None
    if request is not None:
        if not request:
            return []
        names = {tuple(tokens(word["text"])): word["id"] for word in words}
        for name, word_id in names.items():
            if tuple(request[:len(name)]) == name:
                return [word_id]
        if request[0] not in DESCRIPTIVE_HEADS:
            return []
        query = " ".join(request)
    return [word["id"] for word in search(words, query, descriptions=True, editorial=editorial)[:3]]


def load_catalog():
    themes, editorial, _ = load_inputs()
    extension = json.loads((HERE / "descricoes-v2.json").read_text(encoding="utf-8"))
    editorial = {key: " ".join(filter(None, (editorial.get(key), extra)))
                 for key, extra in extension.items()}
    return themes, editorial


def run(version=5):
    themes, editorial = load_catalog()
    with (HERE / f"consultas-v{version}.tsv").open(encoding="utf-8", newline="") as file:
        cases = list(csv.DictReader(file, delimiter="\t"))
    previous = {case["consulta"] for version in (1, 2, 3)
                for case in load_inputs(f"consultas-v{version}.tsv")[2]}
    with (HERE / "consultas-v4.tsv").open(encoding="utf-8", newline="") as file:
        previous.update(case["consulta"] for case in csv.DictReader(file, delimiter="\t"))
    queries = {case["consulta"] for case in cases}
    for earlier in range(5, version):
        with (HERE / f"consultas-v{earlier}.tsv").open(encoding="utf-8", newline="") as file:
            previous.update(case["consulta"] for case in csv.DictReader(file, delimiter="\t"))
    expected_count = {5: 32, 6: 24, 7: 16, 8: 24, 9: 16, 10: 16, 11: 16}[version]
    if len(cases) != expected_count or len(queries) != expected_count or queries & previous:
        raise ValueError(f"O conjunto exige {expected_count} consultas inéditas e distintas")

    rows = []
    for case in cases:
        words = themes[case["tema"]]
        query = case["consulta"]
        expected_group = "pedido" if requested_terms(query) is not None else "descricao"
        if case["grupo"] != expected_group:
            raise ValueError(f"Grupo incompatível com o padrão de pedido: {case}")
        if case["alvo"] != "-" and case["alvo"] not in {word["id"] for word in words}:
            raise ValueError(f"Alvo fora do tema: {case}")
        baseline = retrieve(words, query, editorial)
        phrase = requested_phrase(query)
        rows.append({
            **case, "referencia": baseline,
            "estrutura": retrieve(words, query, editorial, structured=True),
            "modificadores": baseline if phrase is None else retrieve_with_modifiers(words, phrase, editorial),
            "complemento": baseline if phrase is None else retrieve_with_modifiers(
                words, phrase, editorial, descriptive=True,
            ),
            "material": baseline if phrase is None else retrieve_with_modifiers(
                words, phrase, editorial, descriptive=True, materials=True,
            ),
            "construcao": baseline if phrase is None else retrieve_with_modifiers(
                words, phrase, editorial, descriptive=True, materials=True, constructions=True,
            ),
            "composicao": baseline if phrase is None else retrieve_with_modifiers(
                words, phrase, editorial, descriptive=True, materials=True, constructions=True, composition=True,
            ),
            "composicao_qualificada": baseline if phrase is None else retrieve_with_modifiers(
                words, phrase, editorial, descriptive=True, materials=True, constructions=True,
                composition=True, qualified=True,
            ),
        })
    return {
        "grupos": {group: {method: metrics([row for row in rows if row["grupo"] == group], method)
                           for method in ("referencia", "estrutura", "modificadores", "complemento", "material", "construcao", "composicao", "composicao_qualificada")}
                   for group in dict.fromkeys(row["grupo"] for row in rows)},
        "consultas": rows,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lote", type=int, choices=(5, 6, 7, 8, 9, 10, 11), default=5)
    args = parser.parse_args()
    print(json.dumps(run(args.lote), ensure_ascii=False, indent=2))
