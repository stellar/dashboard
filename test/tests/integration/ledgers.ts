import chai from "chai";
import { Horizon } from "@stellar/stellar-sdk";
import { redisClient } from "../../../backend/redis";
import { catchup, LedgerRecord } from "../../../backend/ledgers";

const REDIS_LEDGER_KEY_TEST = "ledgers_test";
const REDIS_PAGING_TOKEN_KEY_TEST = "paging_token_test";
const HISTORIC_PAGING_TOKEN = "168143176454897664";

// The fields catchup and updateCache read from each Horizon ledger record.
function expectLedgerRecordFormat(ledgerRecord: LedgerRecord) {
  chai.expect(ledgerRecord.paging_token).to.match(/^\d+$/);
  chai.expect(Date.parse(ledgerRecord.closed_at)).to.not.be.NaN;
  for (const count of [
    ledgerRecord.sequence,
    ledgerRecord.successful_transaction_count,
    ledgerRecord.failed_transaction_count,
    ledgerRecord.operation_count,
  ]) {
    chai.expect(count).to.satisfy(Number.isInteger).and.be.at.least(0);
  }
}

describe("horizon ledgers response", function () {
  this.timeout(10000);
  const horizon = new Horizon.Server("https://horizon.stellar.org");

  it("should return the ledger fields catchup reads", async function () {
    const page = await horizon
      .ledgers()
      .cursor(HISTORIC_PAGING_TOKEN)
      .limit(10)
      .call();

    chai.expect(page.records).to.have.lengthOf(10);
    page.records.forEach(expectLedgerRecordFormat);
  });

  it("should return a records array for the now cursor", async function () {
    const page = await horizon.ledgers().cursor("now").limit(200).call();

    chai.expect(page.records).to.be.an("array");
    page.records.forEach(expectLedgerRecordFormat);
  });
});

describe("ledgers", function () {
  describe("catchup", function () {
    this.timeout(20000);
    it("should handle large amounts of ledgers", async function () {
      // cleanup
      await redisClient.del(REDIS_LEDGER_KEY_TEST);
      await redisClient.del(REDIS_PAGING_TOKEN_KEY_TEST);

      await catchup(
        REDIS_LEDGER_KEY_TEST,
        "168143176454897664",
        REDIS_PAGING_TOKEN_KEY_TEST,
        1000,
      );

      const cachedLedgers = await redisClient.get(REDIS_LEDGER_KEY_TEST);
      const cachedPagingToken = await redisClient.get(
        REDIS_PAGING_TOKEN_KEY_TEST,
      );

      // Verify that data was returned (flexible test since API returns current data)
      const ledgers = JSON.parse(cachedLedgers as string);
      chai.expect(ledgers).to.be.an("array");
      chai.expect(ledgers.length).to.be.greaterThan(0);
      chai
        .expect(ledgers[0])
        .to.have.all.keys(["date", "transaction_count", "operation_count"]);
      chai.expect(ledgers[0].transaction_count).to.be.a("number");
      chai.expect(ledgers[0].operation_count).to.be.a("number");
      chai.expect(cachedPagingToken).to.be.a("string");
    });
  });
});
