"""Compare a Random Forest with the first rule-based suggestion on synthetic data."""

import json
import subprocess
from pathlib import Path

from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction import DictVectorizer
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import LeaveOneGroupOut, cross_val_predict
from sklearn.pipeline import make_pipeline


SEED = 42


def main():
    generator = Path(__file__).with_name("scenarios.mjs")
    rows = json.loads(subprocess.check_output(["node", str(generator)], text=True))
    features = [row["features"] for row in rows]
    actions = [row["action"] for row in rows]
    profiles = [row["profile"] for row in rows]
    split = LeaveOneGroupOut()
    baseline = make_pipeline(DictVectorizer(), DummyClassifier(strategy="most_frequent"))
    forest = make_pipeline(
        DictVectorizer(), RandomForestClassifier(n_estimators=100, random_state=SEED)
    )
    baseline_predictions = cross_val_predict(baseline, features, actions, groups=profiles, cv=split)
    predictions = cross_val_predict(forest, features, actions, groups=profiles, cv=split)

    # With no local completion and no review due, leave the current activity available.
    no_records = [
        index for index, case in enumerate(features)
        if case["independent"] == case["assisted"] == 0 and not case["dueForReview"]
    ]
    guarded = predictions.tolist()
    for index in no_records:
        guarded[index] = "maintain"

    print(f"Cenários sintéticos: {len(rows)} | perfis retidos um a um: {len(set(profiles))}")
    print(f"Concordância da ação mais frequente: {accuracy_score(actions, baseline_predictions):.1%}")
    print(f"Concordância da Random Forest: {accuracy_score(actions, predictions):.1%}")
    print(f"Concordância da Random Forest com regra de continuidade: {accuracy_score(actions, guarded):.1%}")
    print(f"Casos sem conclusão e sem revisita pendente: {len(no_records)}")
    for label, results in [("Floresta", predictions), ("Com regra", guarded)]:
        correct = sum(actions[i] == results[i] for i in no_records)
        print(f"  {label}: {correct}/{len(no_records)} em acordo com o planejador")
    print(classification_report(actions, predictions, zero_division=0))
    print("Divergências restantes com a regra de continuidade:")
    for case, expected, predicted in zip(features, actions, guarded):
        if expected != predicted:
            print(f"  {json.dumps(case, sort_keys=True)} | regra: {expected} | floresta: {predicted}")


    compare_hybrid(rows, actions, predictions, set(no_records))

    print("\nTeste com preferências explícitas fora do treino:")
    for preference in rows[0]["preferenceCandidates"]:
        preferred_actions = [row["preferenceCandidates"][preference][0] for row in rows]
        changed = [
            index for index, (default, preferred) in enumerate(zip(actions, preferred_actions))
            if default != preferred
        ]
        correct = sum(predictions[i] == preferred_actions[i] for i in changed)
        print(f"  {preference}: {len(changed)}/{len(rows)} mudaram de ação nas regras")
        print(f"    Concordância geral da floresta: {accuracy_score(preferred_actions, predictions):.1%}")
        if changed:
            print(f"    Concordância onde houve mudança: {correct}/{len(changed)}")


def hybrid_action(candidates, prediction, follow_planner):
    if follow_planner or prediction not in candidates:
        return candidates[0]
    return prediction


def compare_hybrid(rows, actions, predictions, no_records):
    reorders = 0
    rejected = 0
    for index, (row, prediction) in enumerate(zip(rows, predictions)):
        candidates = row["candidates"]
        action = hybrid_action(candidates, prediction, index in no_records)
        rejected += prediction not in candidates
        reorders += action != actions[index]

    print("\nExperimento híbrido:")
    print(f"  Cenários padrão com previsão fora das opções do planejador: {rejected}/{len(rows)}")
    print(f"  Cenários padrão reordenados pela floresta: {reorders}/{len(rows)}")
    comparisons = [
        (candidates[0], hybrid_action(candidates, prediction, follow_planner=True))
        for row, prediction in zip(rows, predictions)
        for candidates in row["preferenceCandidates"].values()
    ]
    preserved = sum(first == selected for first, selected in comparisons)
    print(f"  Variantes com preferência explícita que seguiram as regras: {preserved}/{len(comparisons)}")


if __name__ == "__main__":
    main()
