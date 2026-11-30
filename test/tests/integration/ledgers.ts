import chai from "chai";
import { redisClient } from "../../../backend/redis";
import { catchup } from "../../../backend/ledgers";

const REDIS_LEDGER_KEY_TEST = "ledgers_test";
const REDIS_PAGING_TOKEN_KEY_TEST = "paging_token_test";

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
