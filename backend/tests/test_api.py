import json
from datetime import date

import boto3
import pytest
from moto import mock_aws

from haushalt import api
from haushalt.repo import Repo


def event(method, path, body=None):
    return {
        "rawPath": path,
        "requestContext": {"http": {"method": method}},
        "body": json.dumps(body) if body is not None else None,
    }


@pytest.fixture
def repo(monkeypatch):
    monkeypatch.setenv("AWS_DEFAULT_REGION", "eu-central-1")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("DOCS_BUCKET", "docs")
    with mock_aws():
        ddb = boto3.resource("dynamodb")
        table = ddb.create_table(
            TableName="t",
            KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
            AttributeDefinitions=[
                {"AttributeName": "pk", "AttributeType": "S"},
                {"AttributeName": "sk", "AttributeType": "S"},
            ],
            BillingMode="PAY_PER_REQUEST",
        )
        boto3.client("s3").create_bucket(
            Bucket="docs", CreateBucketConfiguration={"LocationConstraint": "eu-central-1"}
        )
        yield Repo(table)


def call(repo, method, path, body=None):
    res = api.handler(event(method, path, body), repo=repo)
    return res["statusCode"], json.loads(res["body"])


def seed(repo):
    assert (
        call(
            repo,
            "PUT",
            "/api/settings",
            {
                "income": [
                    {"person": "A", "kind": "lohn", "amount": 3000},
                    {"person": "B", "kind": "lohn", "amount": 2000},
                ],
                "hohe_kante_months": 3,
                "sonderposten": [],
                "split_rules": [{"valid_from": "2026-01", "shares": {"urlaub": 0.8, "quatschgeld": 0.2}}],
                "goals": [{"account": "quatschgeld", "name": "Akku", "amount": 1000}],
            },
        )[0]
        == 200
    )
    assert (
        call(repo, "PUT", "/api/contracts/miete", {"name": "Miete", "who": "Alle", "turnus": 1, "amount": 2000})[0]
        == 200
    )
    assert call(repo, "PUT", "/api/budgets/2026-01", {"life": 1600, "fun": 1100})[0] == 200


def test_full_month_close(repo):
    seed(repo)
    status, _ = call(repo, "PUT", "/api/months/2026-10", {"balances": {"hohe_kante": 14000, "etf": 1000}})
    assert status == 200
    call(repo, "PUT", "/api/months/2026-11", {"life_spent": 1500, "fun_spent": 1000})
    call(repo, "PUT", "/api/months/2026-11", {"balances": {"hohe_kante": 14500, "etf": 900, "quatschgeld": 400}})
    status, month = call(repo, "PUT", "/api/months/2026-11", {"steps": {"budgets_eintragen": True}})
    assert status == 200
    assert month["life_spent"] == 1500
    assert month["balances"]["etf"] == 900

    status, view = call(repo, "GET", "/api/months/2026-11/close")
    assert status == 200
    assert view["result"]["bilanz"] == 200
    assert view["result"]["transfers"] == {"urlaub": 160, "quatschgeld": 40}
    assert view["steps"][0] == {"key": "budgets_eintragen", "label": "Budgetüberschüsse eintragen", "done": True}
    assert view["limit"] == 3000
    assert view["cut_options"] == []
    assert view["goals"][0]["missing"] == 500
    assert view["etf_transfer"] == 0
    assert view["delta"]["deltas"]["hohe_kante"] == 500
    assert view["previous_balances"]["etf"] == 1000


def test_cut_options_when_over_limit(repo):
    seed(repo)
    call(repo, "PUT", "/api/contracts/neu", {"name": "Neu", "turnus": 1, "amount": 355})
    _, view = call(repo, "GET", "/api/months/2026-11/close")
    assert view["limit"] == 2645
    assert {o["key"]: (o["life"], o["fun"]) for o in view["cut_options"]}["fun"] == (1600, 1040)


def test_state_and_history(repo):
    seed(repo)
    call(repo, "PUT", "/api/months/2026-01", {"life_spent": 1, "fun_spent": 2, "balances": {"etf": 5}})
    _, state = call(repo, "GET", "/api/state")
    assert [c["id"] for c in state["contracts"]] == ["miete"]
    assert "2026-01" in state["months"]
    _, history = call(repo, "GET", "/api/history")
    assert history["month"][0]["alles"] == 5
    assert history["spent"] == [{"month": "2026-01", "life": 1, "fun": 2}]


def test_delete_contract(repo):
    seed(repo)
    assert call(repo, "DELETE", "/api/contracts/miete")[0] == 200
    assert call(repo, "GET", "/api/state")[1]["contracts"] == []


def test_check_up(repo, monkeypatch):
    seed(repo)

    class FixedDate(date):
        @classmethod
        def today(cls):
            return cls(2026, 1, 16)

    monkeypatch.setattr(api, "date", FixedDate)
    status, view = call(repo, "POST", "/api/check-up", {"life_rest": 800, "fun_rest": 100})
    assert status == 200
    assert view["days_left"] == 16
    assert view["lines"][1]["on_track"] is False
    assert call(repo, "POST", "/api/check-up", {"life_rest": 1})[0] == 400


def test_documents(repo):
    status, doc = call(repo, "POST", "/api/documents", {"month": "2026-11", "filename": "entgelt.pdf"})
    assert status == 200
    assert doc["key"] == "entgelt/2026-11/entgelt.pdf"
    boto3.client("s3").put_object(Bucket="docs", Key=doc["key"], Body=b"%PDF")
    status, docs = call(repo, "GET", "/api/documents")
    assert status == 200
    assert docs[0]["key"] == doc["key"]
    assert call(repo, "POST", "/api/documents", {"month": "2026-11", "filename": "../x"})[0] == 400


@pytest.mark.parametrize(
    ("method", "path", "body", "status"),
    [
        ("GET", "/api/nope", None, 404),
        ("PUT", "/api/months/2026-13", {}, 400),
        ("PUT", "/api/months/2026-11", {"steps": {"unbekannt": True}}, 400),
        ("PUT", "/api/contracts/Bad_Id", {"name": "x", "amount": 1}, 400),
        ("PUT", "/api/contracts/ok", {"name": "x"}, 400),
        ("PUT", "/api/contracts/ok", {"name": "x", "amount": 1, "turnus": 2}, 400),
        ("PUT", "/api/contracts/ok", {"name": "x", "amount": 1, "ends": "kaputt"}, 400),
        ("PUT", "/api/budgets/2026-01", {"life": 1}, 400),
    ],
)
def test_validation(repo, method, path, body, status):
    assert call(repo, method, path, body)[0] == status


def test_invalid_json(repo):
    ev = event("PUT", "/api/settings")
    ev["body"] = "{nope"
    assert api.handler(ev, repo=repo)["statusCode"] == 400
    ev["body"] = "[]"
    assert api.handler(ev, repo=repo)["statusCode"] == 400


def test_check_up_without_budget(repo):
    assert call(repo, "POST", "/api/check-up", {"life_rest": 1, "fun_rest": 1})[0] == 409


def test_month_helpers():
    assert api.next_month("2026-12") == "2027-01"
    assert api.previous_month("2027-01") == "2026-12"
    assert api.previous_month("2026-11") == "2026-10"
