const path = require('path');
const BaseDB = require('../../main/utils/DB/baseDB');
const Logger = require('../../main/utils/log/logger');
const JSONLoader = require('../../main/utils/data/JSONLoader');
require('dotenv').config({ path: path.join(__dirname, '../../../', '.env.test'), override: true });

class QuoteDB extends BaseDB {
  constructor() {
    super(
      '' || process.env.DB_HOST,
      '' || process.env.DB_USERNAME,
      '' || process.env.DB_PASSWORD,
      '' || process.env.DB_QUOTE_DATABASE,
      '' || process.env.DB_PORT,
    );
  }

  async getQuoteData(quoteNumber) {
    const select = (await this.sqlSelect(
      'quotes',
      '*',
      'WHERE parent_id IN (?)',
      [quoteNumber],
      { hasLogger: false },
    )).pop();
    return select;
  }

  async waitQuoteIsSetToOnes(quoteNumber) {
    Logger.log('[inf] ▶ wait quote is set to ones status');
    const target = 'is_set_to_ones';
    while (true) { // eslint-disable-line no-constant-condition
      // eslint-disable-next-line no-await-in-loop
      const quoteInOnesStatus = (await this.sqlSelect(
        'quotes',
        target,
        'WHERE `id` = ?',
        [quoteNumber],
        { hasLogger: false },
      )).pop()[target];
      if (quoteInOnesStatus === JSONLoader.dictOnes.quote_is_set_to_ones.true) break;
    }
  }
}

module.exports = new QuoteDB();
