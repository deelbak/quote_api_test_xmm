const chai = require('chai');
chai.use(require('chai-subset'));
chai.use(require('chai-json-schema'));
const moment = require('moment');
const Logger = require('../../main/utils/log/logger');
const JSONLoader = require('../../main/utils/data/JSONLoader');
const quoteAPI = require('../API/quoteAPI');
const kaskoAPI = require('../API/kaskoAPI');
const ESBDAPI = require('../API/ESBDAPI');
const onesAPI = require('../API/onesAPI');
const kaskoDB = require('../DB/kaskoDB');
const quoteDB = require('../DB/quoteDB');
const onesDB = require('../DB/onesDB');
const TWBAPI = require('../API/TWBAPI');
const DataUtils = require('../../main/utils/data/dataUtils');

chai.should();
const today = moment().format(JSONLoader.testData.datesFormatReport);
const setPolicyTWB = async (policyNumber) => {
  if (JSONLoader.configData.setPolicyWaitingTWB) {
    const response = await TWBAPI.startSetPolicyWaiting();
    response.status.should.be.equal(200);
    response.data.should.containSubset(JSONLoader.templateResponse.startSetPolicyWaiting);
  } else {
    const onesContent = await onesDB.getOnesContent(policyNumber);
    const response = await TWBAPI.setPolicy(onesContent);
    response.status.should.be.equal(200);
    response.data.should.containSubset(JSONLoader.templateResponse.setPolicyTWB);
    response.data.message
      .should.be.equal(`Договор №${policyNumber} от ${today} успешно создан!`);
  }
};

const getIssuedPolicy = async (policyNumber) => {
  const getPolicyResponse = JSONLoader.configData.getPolicyTWB
    ? await TWBAPI.getPolicy(policyNumber)
    : await onesAPI.getPolicy(policyNumber);
  getPolicyResponse.status.should.be.equal(200);
  getPolicyResponse.data.contracts[0].policy_status
    .should.be.equal(JSONLoader.dictOnes.policy_status.issued);
  return getPolicyResponse;
};

describe("Quote API Test Suite from a Manager's Perspective:", async () => {
  beforeEach(function () { // eslint-disable-line func-names
    if (!JSONLoader.configData.parallel) Logger.log(this.currentTest.title);
  });

  it('Test Kasko issue based on quote request', async () => {
    await quoteAPI.setToken();
    const { response, params } = await quoteAPI.createRequest();
    response.status.should.be.equal(200);
    response.data.should.containSubset(JSONLoader.templateResponse.createRequest);
    response.data.should.be.jsonSchema(JSONLoader.createRequestResponseSchema);
    const responseID = response.data.data.id;
    const parentID = response.data.data.parent_id;
    const responseUpdate = await quoteAPI.updateRequest(responseID, params);
    responseUpdate.status.should.be.equal(200);
    responseUpdate.data.should.be.jsonSchema(JSONLoader.updateRequestResponseSchema)
      .and.containSubset(JSONLoader.templateResponse.updateRequest);
    const responseUpdateID = responseUpdate.data.data.id;

    await quoteAPI.setToken({ role: 'underwriter' });
    const approveRequest = await quoteAPI.approveRequest(responseUpdateID);
    approveRequest.status.should.be.equal(200);
    approveRequest.data.should.containSubset(JSONLoader.templateResponse.approveRequest);
    const approvedID = approveRequest.data.data.id;
    await quoteDB.waitQuoteIsSetToOnes(approvedID);
    await kaskoDB.waitSyncQuoteAsPolicy(parentID);
    const newResponse = await kaskoAPI.quotesSetPolicy(responseID);
    newResponse.response.status.should.be.equal(200);
    newResponse.response.data.should.be.jsonSchema(JSONLoader.quotesSetPolicyResponseSchema)
      .and.containSubset(JSONLoader.templateResponse.setPolicy);

    const policyNumber = newResponse.response.data.data.policy_number;
    await onesDB.waitStatusCodeUpdate(policyNumber);
    await setPolicyTWB(policyNumber);
    const getPolicyResponse = await getIssuedPolicy(policyNumber);
    const getContractDsAutoByNumberResponse = await ESBDAPI
      .getContractDsAutoByNumber(policyNumber);
    getContractDsAutoByNumberResponse.status.should.be.equal(200);

    let mappedData = DataUtils.mapESBDToOnes(
      getPolicyResponse.data,
      getContractDsAutoByNumberResponse.data,
    );
    getPolicyResponse.data.should.containSubset(mappedData);

    const policyId = await kaskoDB.getPolicyId(responseID);
    const holder = await kaskoDB.getHolderData(policyId);
    const beneficiary = await kaskoDB.getBeneficiaryData(policyId);
    const cars = await kaskoDB.getCarsData(policyId);
    const quoteData = await quoteDB.getQuoteData(responseID);
    const premium = await kaskoDB.getPremium(policyId);
    const requestBody = {
      holder: holder[0],
      beneficiary: beneficiary[0],
      cars,
      ...quoteData,
    };

    requestBody.root_premium = premium;
    delete requestBody.premium;

    mappedData = DataUtils.mapRequestToOnes(
      getPolicyResponse.data,
      requestBody,
      JSONLoader.requestToGetPolicyMapSchema,
    );
    getPolicyResponse.data.should.containSubset(mappedData);
  });

  it('Test Kasko issue based on quote request without file', async () => {
    await quoteAPI.setToken();
    const { response, params } = await quoteAPI.createRequestWithoutFile();
    response.status.should.be.equal(200);
    response.data.should.containSubset(JSONLoader.templateResponse.createRequest);
    response.data.should.be.jsonSchema(JSONLoader.createRequestResponseSchema);
    const responseID = response.data.data.id;
    const parentID = response.data.data.parent_id;
    const responseUpdate = await quoteAPI.updateRequestWithoutFile(responseID, params);
    responseUpdate.status.should.be.equal(200);
    responseUpdate.data.should.be.jsonSchema(JSONLoader.updateRequestResponseSchema)
      .and.containSubset(JSONLoader.templateResponse.updateRequest);
    const responseUpdateID = responseUpdate.data.data.id;

    await quoteAPI.setToken({ role: 'underwriter' });
    const approveRequest = await quoteAPI.approveRequest(responseUpdateID);
    approveRequest.status.should.be.equal(200);
    approveRequest.data.should.containSubset(JSONLoader.templateResponse.approveRequest);
    const approvedID = approveRequest.data.data.id;
    await quoteDB.waitQuoteIsSetToOnes(approvedID);
    await kaskoDB.waitSyncQuoteAsPolicy(parentID);
    const newResponse = await kaskoAPI.quotesSetPolicy(responseID);
    newResponse.response.status.should.be.equal(200);
    newResponse.response.data.should.be.jsonSchema(JSONLoader.quotesSetPolicyResponseSchema)
      .and.containSubset(JSONLoader.templateResponse.setPolicy);

    const policyNumber = newResponse.response.data.data.policy_number;
    await onesDB.waitStatusCodeUpdate(policyNumber);
    await setPolicyTWB(policyNumber);
    const getPolicyResponse = await getIssuedPolicy(policyNumber);
    const getContractDsAutoByNumberResponse = await ESBDAPI
      .getContractDsAutoByNumber(policyNumber);
    getContractDsAutoByNumberResponse.status.should.be.equal(200);

    let mappedData = DataUtils.mapESBDToOnes(
      getPolicyResponse.data,
      getContractDsAutoByNumberResponse.data.data,
      JSONLoader.getContractByNumberToGetPolicyMapSchemaWithoutFile,
    );
    getPolicyResponse.data.should.containSubset(mappedData);

    const policyId = await kaskoDB.getPolicyId(responseID);
    const holder = await kaskoDB.getHolderData(policyId);
    const beneficiary = await kaskoDB.getBeneficiaryData(policyId);
    const cars = await kaskoDB.getCarsData(policyId);
    const quoteData = await quoteDB.getQuoteData(responseID);
    const premium = await kaskoDB.getPremium(policyId);
    const requestBody = {
      holder: holder[0],
      beneficiary: beneficiary[0],
      cars,
      ...quoteData,
    };

    requestBody.root_premium = premium;
    delete requestBody.premium;

    mappedData = DataUtils.mapRequestToOnes(
      getPolicyResponse.data,
      requestBody,
      JSONLoader.requestToGetPolicyMapSchemaWithoutFile,
    );
    getPolicyResponse.data.should.containSubset(mappedData);
  });

  afterEach(function () { // eslint-disable-line func-names
    if (!JSONLoader.configData.parallel
      && this.currentTest.state) Logger.log(this.currentTest.state);
  });
});
