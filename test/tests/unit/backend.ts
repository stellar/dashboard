import chai from "chai";
import { Horizon } from "@stellar/stellar-sdk";
import { redisClient } from "../../../backend/redis";
import { updateCache, catchup, LedgerRecord } from "../../../backend/ledgers";

const REDIS_LEDGER_KEY_TEST = "ledgers_test";
const REDIS_PAGING_TOKEN_KEY_TEST = "paging_token_test";

describe("ledgers", function () {
  describe("updateCache", function () {
    it("should store cache with correct data", async function () {
      // cleanup
      await redisClient.del(REDIS_LEDGER_KEY_TEST);
      await redisClient.del(REDIS_PAGING_TOKEN_KEY_TEST);

      const ledgers: LedgerRecord[] = [
        {
          paging_token: "101",
          sequence: 10001,
          successful_transaction_count: 10,
          failed_transaction_count: 5,
          operation_count: 50,
          closed_at: "2022-01-11T01:06:00Z",
        },
        {
          paging_token: "102",
          sequence: 10002,
          successful_transaction_count: 20,
          failed_transaction_count: 10,
          operation_count: 100,
          closed_at: "2022-01-12T01:06:00Z",
        },
        {
          paging_token: "103",
          sequence: 10003,
          successful_transaction_count: 30,
          failed_transaction_count: 20,
          operation_count: 200,
          closed_at: "2022-01-12T01:07:00Z",
        },
      ];

      await updateCache(
        ledgers,
        REDIS_LEDGER_KEY_TEST,
        REDIS_PAGING_TOKEN_KEY_TEST,
      );

      const cachedLedgers = await redisClient.get(REDIS_LEDGER_KEY_TEST);
      const cachedPagingToken = await redisClient.get(
        REDIS_PAGING_TOKEN_KEY_TEST,
      );
      chai.expect(JSON.parse(cachedLedgers as string)).to.eql([
        {
          date: "01-12",
          transaction_count: 80,
          operation_count: 300,
        },
        {
          date: "01-11",
          transaction_count: 15,
          operation_count: 50,
        },
      ]);
      chai.assert.equal(cachedPagingToken as string, "103");
    });
    it("should sort December before November in a Nov-Dec window", async function () {
      await redisClient.del(REDIS_LEDGER_KEY_TEST);
      await redisClient.del(REDIS_PAGING_TOKEN_KEY_TEST);

      const ledgers: LedgerRecord[] = [
        {
          paging_token: "201",
          sequence: 20001,
          successful_transaction_count: 10,
          failed_transaction_count: 0,
          operation_count: 20,
          closed_at: "2022-11-29T12:00:00Z",
        },
        {
          paging_token: "202",
          sequence: 20002,
          successful_transaction_count: 15,
          failed_transaction_count: 0,
          operation_count: 30,
          closed_at: "2022-11-30T12:00:00Z",
        },
        {
          paging_token: "203",
          sequence: 20003,
          successful_transaction_count: 20,
          failed_transaction_count: 0,
          operation_count: 40,
          closed_at: "2022-12-01T12:00:00Z",
        },
      ];

      await updateCache(
        ledgers,
        REDIS_LEDGER_KEY_TEST,
        REDIS_PAGING_TOKEN_KEY_TEST,
      );

      const cached = JSON.parse(
        (await redisClient.get(REDIS_LEDGER_KEY_TEST)) as string,
      );
      const dates = cached.map((l: any) => l.date);
      chai.expect(dates).to.eql(["12-01", "11-30", "11-29"]);
    });
    it("should sort January before December at year boundary", async function () {
      await redisClient.del(REDIS_LEDGER_KEY_TEST);
      await redisClient.del(REDIS_PAGING_TOKEN_KEY_TEST);

      const ledgers: LedgerRecord[] = [
        {
          paging_token: "301",
          sequence: 30001,
          successful_transaction_count: 5,
          failed_transaction_count: 0,
          operation_count: 10,
          closed_at: "2022-12-30T12:00:00Z",
        },
        {
          paging_token: "302",
          sequence: 30002,
          successful_transaction_count: 5,
          failed_transaction_count: 0,
          operation_count: 10,
          closed_at: "2022-12-31T12:00:00Z",
        },
        {
          paging_token: "303",
          sequence: 30003,
          successful_transaction_count: 5,
          failed_transaction_count: 0,
          operation_count: 10,
          closed_at: "2023-01-01T12:00:00Z",
        },
        {
          paging_token: "304",
          sequence: 30004,
          successful_transaction_count: 5,
          failed_transaction_count: 0,
          operation_count: 10,
          closed_at: "2023-01-02T12:00:00Z",
        },
      ];

      await updateCache(
        ledgers,
        REDIS_LEDGER_KEY_TEST,
        REDIS_PAGING_TOKEN_KEY_TEST,
      );

      const cached = JSON.parse(
        (await redisClient.get(REDIS_LEDGER_KEY_TEST)) as string,
      );
      const dates = cached.map((l: any) => l.date);
      chai.expect(dates).to.eql(["01-02", "01-01", "12-31", "12-30"]);
    });
  });
  describe("catchup", function () {
    this.timeout(20000);
    it("should not update if caught up", async function () {
      await redisClient.set(REDIS_LEDGER_KEY_TEST, "[]");
      await redisClient.set(REDIS_PAGING_TOKEN_KEY_TEST, "10");

      // Once caught up, Horizon returns an empty page. Stub it: live pubnet
      // closes a ledger every ~5s, so a real call can return one mid-test.
      const originalLedgers = Horizon.Server.prototype.ledgers;
      const emptyPage = { call: async () => ({ records: [] }) };
      Horizon.Server.prototype.ledgers = function () {
        return {
          cursor: () => ({ limit: () => emptyPage }),
        } as unknown as ReturnType<typeof originalLedgers>;
      };
      try {
        await catchup(
          REDIS_LEDGER_KEY_TEST,
          "now",
          REDIS_PAGING_TOKEN_KEY_TEST,
          0,
        );
      } finally {
        Horizon.Server.prototype.ledgers = originalLedgers;
      }

      const cachedLedgers = await redisClient.get(REDIS_LEDGER_KEY_TEST);
      const cachedPagingToken = await redisClient.get(
        REDIS_PAGING_TOKEN_KEY_TEST,
      );
      chai.assert.equal(cachedLedgers as string, "[]");
      chai.assert.equal(cachedPagingToken as string, "10");
    });
    it("should only store last 30 days", async function () {
      // cleanup
      await redisClient.del(REDIS_LEDGER_KEY_TEST);
      await redisClient.del(REDIS_PAGING_TOKEN_KEY_TEST);

      const ledgers: LedgerRecord[] = [];
      for (let i = 1; i <= 31; i++) {
        ledgers.push(
          {
            paging_token: String(100 + 2 * i - 1),
            sequence: 1000 + 2 * i - 1,
            successful_transaction_count: 10 + i,
            failed_transaction_count: 5 + i,
            operation_count: 50 + i,
            closed_at: `2022-01-${("0" + i).slice(-2)}T01:06:00Z`,
          },
          {
            paging_token: String(101 + 2 * i),
            sequence: 1001 + 2 * i,
            successful_transaction_count: 10 + i,
            failed_transaction_count: 5 + i,
            operation_count: 50 + i,
            closed_at: `2022-01-${("0" + i).slice(-2)}T01:06:01Z`,
          },
        );
      }
      await updateCache(
        ledgers,
        REDIS_LEDGER_KEY_TEST,
        REDIS_PAGING_TOKEN_KEY_TEST,
      );

      const cachedLedgers = await redisClient.get(REDIS_LEDGER_KEY_TEST);

      const cachedPagingToken = await redisClient.get(
        REDIS_PAGING_TOKEN_KEY_TEST,
      );
      chai.assert.equal(JSON.parse(cachedLedgers as string).length, 30);
      chai.assert.equal(JSON.parse(cachedLedgers as string)[0].date, "01-31");
      chai.assert.equal(cachedPagingToken as string, "163");
    });
  });
});
