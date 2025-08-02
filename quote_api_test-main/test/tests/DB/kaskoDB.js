const path = require('path');
const BaseDB = require('../../main/utils/DB/baseDB');
const Logger = require('../../main/utils/log/logger');
require('dotenv').config({ path: path.join(__dirname, '../../../', '.env.test'), override: true });

class KaskoDB extends BaseDB {
  constructor() {
    super(
      '' || process.env.DB_HOST,
      '' || process.env.DB_USERNAME,
      '' || process.env.DB_PASSWORD,
      '' || process.env.DB_KASKO_DATABASE,
      '' || process.env.DB_PORT,
    );
  }

  async waitSyncQuoteAsPolicy(quoteNumber) {
    Logger.log('[inf] ▶ wait sync quote as policy');
    const target = 'quote_number';
    while (true) { // eslint-disable-line no-constant-condition
      // eslint-disable-next-line no-await-in-loop
      const kaskoStatus = (await this.sqlSelect(
        'policies',
        target,
        'WHERE `quote_number` = ?',
        [quoteNumber],
        { hasLogger: false },
      )).pop();
      if (kaskoStatus) break;
    }
  }

  async getPolicyId(quoteNumber) {
    const select = (await this.sqlSelect(
      'policies',
      'id',
      'WHERE quote_number IN (?)',
      [quoteNumber],
      { hasLogger: false },
    )).pop();
    return select.id;
  }

  async getCarsData(policyId) {
    const select = (await this.sqlSelect(
      'policy_cars',
      '*',
      'WHERE policy_id IN (?)',
      [policyId],
      { hasLogger: false },
    ));
    return select;
  }

  async getBeneficiaryData(policyId) {
    const select = (await this.sqlSelect(
      'policies',
      'beneficiary',
      'WHERE id IN (?)',
      [policyId],
      { hasLogger: false },
    ));
    return select;
  }

  async getHolderData(policyId) {
    const select = (await this.sqlSelect(
      'clients',
      '*',
      'WHERE policy_id IN (?)',
      [policyId],
      { hasLogger: false },
    ));
    return select;
  }

  async getPremium(policyId) {
    const select = (await this.sqlSelect(
      'policies',
      'premium',
      'WHERE id IN (?)',
      [policyId],
      { hasLogger: false },
    ));
    return select.pop().premium;
  }
}

module.exports = new KaskoDB();
