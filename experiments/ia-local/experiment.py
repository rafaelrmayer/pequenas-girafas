"""Offline experiments. Inputs originate exclusively from the fixtures below."""
import hashlib
import math
import random
import re
import unicodedata
from dataclasses import dataclass

DIMENSIONS = 256
MODEL_VERSION = "char-ngram-256-v1"
THRESHOLD = 0.22


@dataclass(frozen=True)
class Source:
    id: str
    theme: str
    word: str
    excerpt: str
    template: str
    cards: tuple[str, ...]
    version: int = 1
    approved: bool = True


SOURCES = (
    Source("mar/peixe", "mar", "peixe", "animal aquático com nadadeiras que nada no mar",
           "sujeito-verbo", ("o", "peixe", "nada")),
    Source("mar/caranguejo", "mar", "caranguejo", "animal da praia com pinças e casco",
           "sujeito-verbo", ("o", "caranguejo", "anda")),
    Source("astronomia/lua", "astronomia", "lua", "satélite natural que aparece no céu à noite",
           "sujeito-verbo", ("a", "lua", "brilha")),
    Source("natureza/flor", "natureza", "flor", "planta com pétalas que cresce no jardim",
           "sujeito-verbo", ("a", "flor", "cresce")),
)
VOCABULARY = frozenset(("o", "a", "peixe", "caranguejo", "lua", "flor", "nada", "anda", "brilha", "cresce"))


def tokens(text):
    plain = unicodedata.normalize("NFKD", text.casefold())
    return re.findall(r"[a-z0-9]+", "".join(c for c in plain if not unicodedata.combining(c)))


def embedding(text):
    vector = [0.0] * DIMENSIONS
    for word in tokens(text):
        marked = "^" + word + "$"
        for size in (3, 4):
            for offset in range(len(marked) - size + 1):
                gram = marked[offset:offset + size].encode()
                slot = int.from_bytes(hashlib.blake2s(gram, digest_size=4).digest(), "big")
                vector[slot % DIMENSIONS] += 1 if slot & 256 else -1
    length = math.sqrt(sum(value * value for value in vector))
    return tuple(value / length for value in vector) if length else tuple(vector)


def build_index(sources=SOURCES):
    return {
        source.id: embedding(source.word + " " + source.excerpt)
        for source in sources if source.approved and source.version == 1
    }


def retrieve(query, theme, sources=SOURCES, *, lexical=False, index=None):
    index = build_index(sources) if index is None else index
    vector = embedding(query)
    query_words = set(tokens(query))
    ranked = []
    for source in sources:
        if source.theme != theme or not source.approved or source.version != 1 or source.id not in index:
            continue
        if lexical:
            score = len(query_words & set(tokens(source.word + " " + source.excerpt)))
        else:
            score = sum(a * b for a, b in zip(vector, index[source.id], strict=True))
        if score >= (1 if lexical else THRESHOLD):
            ranked.append((score, source))
    return [source for _, source in sorted(ranked, key=lambda pair: (-pair[0], pair[1].id))[:3]]


def editorial_draft(theme, word_id, sources=SOURCES):
    """Retrieve reviewed fixtures and assemble a structured editorial proposal."""
    if word_id not in VOCABULARY:
        return None
    references = retrieve(word_id, theme, sources)
    source = next((item for item in references if item.word == word_id), None)
    if source is None or source.template != "sujeito-verbo" or len(source.cards) != 3:
        return None
    if source.cards[0] not in {"o", "a"} or source.cards[1] != word_id:
        return None
    if source.cards[2] not in {"nada", "anda", "brilha", "cresce"}:
        return None
    return {"proposalType": "frase-guiada", "templateId": source.template,
            "cardIds": list(source.cards), "sourceIds": [source.id],
            "reviewStatus": "pending"}


@dataclass(frozen=True)
class BKT:
    known: float = 0.20
    transition: float = 0.10
    guess: float = 0.20
    slip: float = 0.10

    def __post_init__(self):
        if not (0 <= self.known <= 1 and 0 <= self.transition <= 1
                and 0 < self.guess < 1 and 0 < self.slip < 1):
            raise ValueError("Parâmetros BKT fora dos intervalos permitidos")

    def predict(self):
        return self.known * (1 - self.slip) + (1 - self.known) * self.guess

    def observe(self, correct, *, first=True, supported=False):
        if correct is None or supported or not first:
            return self
        if type(correct) is not bool:
            raise ValueError("A observação precisa ser booleana")
        a = 1 - self.slip if correct else self.slip
        b = self.guess if correct else 1 - self.guess
        posterior = self.known * a / (self.known * a + (1 - self.known) * b)
        return BKT(posterior + (1 - posterior) * self.transition,
                   self.transition, self.guess, self.slip)


class KnowledgeTracker:
    """Maintains independent BKT states for the three editorial skills."""
    def __init__(self):
        self.states = {skill: BKT() for skill in ("associate", "complete_letter", "order_letters")}

    def observe(self, skill, correct, *, first=True, supported=False):
        state = self.states[skill].observe(correct, first=first, supported=supported)
        self.states[skill] = state
        return state


def sigmoid(value):
    return 1 / (1 + math.exp(-max(-40, min(40, value))))


class TinyRanker:
    """Four numeric features, four tanh units and one output. No runtime dependency."""
    def __init__(self, seed=42):
        rng = random.Random(seed)
        self.hidden = [[rng.uniform(-0.3, 0.3) for _ in range(5)] for _ in range(4)]
        self.output = [rng.uniform(-0.3, 0.3) for _ in range(5)]

    def forward(self, features):
        if len(features) != 4 or not all(math.isfinite(v) and 0 <= v <= 1 for v in features):
            raise ValueError("São esperados quatro atributos entre zero e um")
        values = (*features, 1)
        hidden = [math.tanh(sum(weight * value for weight, value in zip(row, values)))
                  for row in self.hidden]
        return values, hidden, sigmoid(sum(a * b for a, b in zip(self.output, (*hidden, 1))))

    def fit(self, samples, epochs=250, rate=0.12):
        for _ in range(epochs):
            for features, label in samples:
                values, hidden, probability = self.forward(features)
                error = probability - label
                for index, (row, activation) in enumerate(zip(self.hidden, hidden)):
                    gradient = error * self.output[index] * (1 - activation**2)
                    for column, value in enumerate(values):
                        row[column] -= rate * gradient * value
                    self.output[index] -= rate * error * activation
                self.output[-1] -= rate * error

    def rank(self, candidates):
        eligible = [item for item in candidates if item[2]]
        return [item[0] for item in sorted(eligible, key=lambda item: -self.forward(item[1])[2])]


TRAIN = (
    ((1, 0, 0, 1), 1), ((0, 1, 0, 0), 0),
    ((0, 0, 1, 1), 1), ((1, 1, 0, 0), 0),
    ((0, 1, 1, 0), 1), ((0, 0, 0, 0), 0),
)
# A small held-out fixture for plumbing, not an independent pedagogical benchmark.
RANK_TEST = (
    ("contexto", (0, 0.1, 0.8, 0.7), True),
    ("repetir", (0.1, 0.7, 0, 0.2), True),
    ("indisponivel", (1, 0, 1, 1), False),
)


def evaluate():
    queries = (("nadadeiras", "mar", "mar/peixe"), ("animal com pinças", "mar", "mar/caranguejo"),
               ("satélite no céu", "astronomia", "astronomia/lua"),
               ("pétalas", "natureza", "natureza/flor"), ("trem elétrico", "mar", None))
    index = build_index()
    retrieval = {}
    for lexical in (True, False):
        hits = reciprocal = false_positives = 0
        for query, theme, expected in queries:
            found = [item.id for item in retrieve(query, theme, lexical=lexical, index=index)]
            if expected is None:
                false_positives += bool(found)
            elif expected in found:
                hits += 1
                reciprocal += 1 / (found.index(expected) + 1)
        retrieval["lexical" if lexical else "embedding"] = {
            "recall_at_3": hits / 4, "mrr": reciprocal / 4, "false_positives": false_positives,
        }
    squared = {"bkt": [], "baseline": []}
    for sequence in ((False, True, True, True), (False, False, True, False)):
        tracker = KnowledgeTracker()
        state = tracker.states["associate"]
        for answer in sequence:
            squared["bkt"].append((state.predict() - answer)**2)
            squared["baseline"].append((0.5 - answer)**2)
            state = tracker.observe("associate", answer)
    ranker = TinyRanker()
    ranker.fit(TRAIN)
    return {"retrieval": retrieval, "editorial": editorial_draft("mar", "peixe"),
            "brier": {key: sum(values) / len(values) for key, values in squared.items()},
            "rank": ranker.rank(RANK_TEST), "rank_baseline": ["contexto", "repetir"],
            "embedding_model": MODEL_VERSION, "network_parameters": 25}


if __name__ == "__main__":
    import json
    print(json.dumps(evaluate(), indent=2, ensure_ascii=False))
