const moment = require('moment-timezone');
const allureCommandline = require('allure-commandline');
const path = require('path');
const { createWriteStream } = require('fs');
const authAPI = require('../tests/API/authAPI');
const quoteAPI = require('../tests/API/quoteAPI');
const ESBDAPI = require('../tests/API/ESBDAPI');
const onesAPI = require('../tests/API/onesAPI');
const dictionaryAPI = require('../tests/API/dictionaryAPI');
const Logger = require('./utils/log/logger');
const JSONLoader = require('./utils/data/JSONLoader');
const kaskoAPI = require('../tests/API/kaskoAPI');
const kaskoDB = require('../tests/DB/kaskoDB');
const quoteDB = require('../tests/DB/quoteDB');
const onesDB = require('../tests/DB/onesDB');

const testClientsFileLocation = path.join(__dirname, '../resources/data/testClients.json');
const testCarsFileLocation = path.join(__dirname, '../resources/data/testCars.json');

const generateAllureReport = async () => {
  Logger.log('[inf] ▶ generate allure report');
  const generation = allureCommandline(JSONLoader.configData.allureCommandlineArgs);

  return new Promise((resolve, reject) => {
    const generationTimeout = setTimeout(() => {
      reject(new Error('[err]   timeout reached while generating allure report!'));
    }, 20000);
    generation.on('exit', (exitCode) => {
      clearTimeout(generationTimeout);
      if (exitCode !== 0) {
        return reject(new Error('[err]   could not generate allure report!'));
      }
      return resolve();
    });
  });
};

exports.mochaHooks = {
  async beforeAll() {
    moment.tz.setDefault(JSONLoader.configData.timezone);
    if (JSONLoader.configData.parallel) {
      const title = this.test.parent.suites[0].tests[0].file
        .split('/').pop().split('.').reverse()
        .pop();
      Logger.log(`${title} test log:`, title);
    }

    await kaskoDB.createConnection();
    await quoteDB.createConnection();
    await onesDB.createConnection();
    await authAPI.setToken();
    await ESBDAPI.setToken();
    await onesAPI.setToken();
    await dictionaryAPI.setToken();
    await quoteAPI.setToken();
    await kaskoAPI.setToken();
    await dictionaryAPI.toggleServer();
    await dictionaryAPI.toggleVerification();
    const clients = await dictionaryAPI.fetchAllTestClients();
    const cars = await dictionaryAPI.fetchAllTestCars();
    let stream = createWriteStream(testClientsFileLocation);
    stream.write(JSON.stringify(clients.data, null, 2));
    stream = createWriteStream(testCarsFileLocation);
    stream.write(JSON.stringify(cars.data, null, 2));
  },
  async afterAll() {
    await kaskoDB.closeConnection();
    await quoteDB.closeConnection();
    await onesDB.closeConnection();
    /* eslint no-unused-expressions: ["error", { "allowTernary": true }] */
    this.test.parent.suites
      .some((suite) => suite.tests.some((test) => test.state === 'failed'))
      ? Logger.log(JSONLoader.configData.failed)
      : Logger.log(JSONLoader.configData.passed);

    if (JSONLoader.configData.parallel) {
      Logger.logParallel();
      Logger.logToFileParallel();
    }

    try {
      await generateAllureReport();
    } catch (error) {
      Logger.log(error.message);
    }
  },
};
