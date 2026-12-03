"""Compare a Random Forest with the first rule-based suggestion on synthetic data."""

import json
import subprocess
from pathlib import Path

from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction import DictVectorizer
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import GroupShuffleSplit


SEED = 42


def main():
    generator = Path(__file__).with_name("scenarios.mjs")
    rows = json.loads(subprocess.check_output(["node", str(generator)], text=True))
    features = [row["features"] for row in rows]
    actions = [row["action"] for row in rows]
    profiles = [row["profile"] for row in rows]
    train, test = next(
        GroupShuffleSplit(n_splits=1, test_size=0.3, random_state=SEED)
        .split(features, actions, groups=profiles)
    )

    vectorizer = DictVectorizer()
    train_features = vectorizer.fit_transform([features[i] for i in train])
    test_features = vectorizer.transform([features[i] for i in test])
    train_actions = [actions[i] for i in train]
    test_actions = [actions[i] for i in test]

    baseline = DummyClassifier(strategy="most_frequent").fit(train_features, train_actions)
    forest = RandomForestClassifier(n_estimators=100, random_state=SEED)
    predictions = forest.fit(train_features, train_actions).predict(test_features)

    print(f"Cenários sintéticos: {len(rows)} | treino: {len(train)} | teste: {len(test)}")
    print(f"Concordância da ação mais frequente: {accuracy_score(test_actions, baseline.predict(test_features)):.1%}")
    print(f"Concordância da Random Forest com as regras: {accuracy_score(test_actions, predictions):.1%}")
    missing = sorted(set(test_actions) - set(train_actions))
    if missing:
        print(f"Ações do teste ausentes no treino: {', '.join(missing)}")
    print(classification_report(test_actions, predictions, zero_division=0))
    for index, predicted in zip(test, predictions):
        if actions[index] != predicted:
            print(f"Exemplo de divergência: {features[index]} | regra: {actions[index]} | floresta: {predicted}")
            break


if __name__ == "__main__":
    main()
