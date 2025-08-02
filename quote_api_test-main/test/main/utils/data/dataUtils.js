const fs = require('fs');
const moment = require('moment-timezone');
const JSONMapper = require('./JSONMapper');
const JSONLoader = require('./JSONLoader');
const Logger = require('../log/logger');

class DataUtils {
  static saveToJSON(obj) {
    const [name] = Object.keys(obj);
    const data = obj[name];
    const replacer = (key, value) => (typeof value === 'undefined' ? null : value);
    fs.writeFileSync(`./test/artifacts/${name}.json`, JSON.stringify(data, replacer, 4));
  }

  static passBugsQuote(mappedData) {
    const outputData = { ...mappedData };
    // Pass Quote bug with "client_form" value
    if (typeof outputData['contracts.0.agent_comission'] === 'string') {
      outputData['contracts.0.agent_comission'] = Number(outputData['contracts.0.agent_comission']);
    }
    return outputData;
  }

  static passBugsQuoteToOnes(mappedData) {
    const outputData = { ...mappedData };
    // Pass Quote to ones bug with agent_commision value
    if (typeof outputData.agent_commission === 'string') {
      outputData.agent_commission = Number(outputData.agent_commission);
    }
    return outputData;
  }

  static passBugsESBD(mappedData, getPolicyData) {
    const outputData = { ...mappedData };
    // Pass ESBD bug with "client_form" value
    if (outputData['contracts.0.clients.0.client_form'] !== getPolicyData.contracts[0].clients[0].client_form) {
      outputData['contracts.0.clients.0.client_form'] = getPolicyData.contracts[0].clients[0].client_form;
    }
    // Pass ESBD bug with "verify_type_id" value
    if (outputData['contracts.0.beneficiarys.0.verify_type_id'] !== getPolicyData.contracts[0].beneficiarys[0].verify_type_id) {
      outputData['contracts.0.beneficiarys.0.verify_type_id'] = getPolicyData.contracts[0].beneficiarys[0].verify_type_id;
    }

    return outputData;
  }

  static passBugsTWB(mappedData, getPolicyData) {
    const outputData = { ...mappedData };
    // Pass TWB bug with "verify_bool" value without verification
    if (getPolicyData.contracts[0].verify_bool === 1
    && outputData['contracts.0.verify_bool'] === 0) {
      outputData['contracts.0.verify_bool'] = getPolicyData.contracts[0].verify_bool;
    }

    // Pass TWB bug with "verify_bool" and "verify_type_id" in beneficiarys without verification
    if (getPolicyData.contracts[0].beneficiarys[0].verify_bool !== outputData['contracts.0.beneficiarys.0.verify_bool']) {
      outputData['contracts.0.beneficiarys.0.verify_bool'] = getPolicyData.contracts[0].beneficiarys[0].verify_bool;
    }
    if (getPolicyData.contracts[0].beneficiarys[0].verify_type_id !== outputData['contracts.0.beneficiarys.0.verify_type_id']) {
      outputData['contracts.0.beneficiarys.0.verify_type_id'] = getPolicyData.contracts[0].beneficiarys[0].verify_type_id;
    }

    // // Pass TWB bug with "ins_premium" value
    const insuredObjects = getPolicyData.contracts[0].insured_objects;

    for (let i = 0; i < insuredObjects.length; i += 1) {
      const actual = insuredObjects[i].ins_premium;
      const expected = outputData[`contracts.0.insured_objects.${i}.ins_premium`];

      if (actual !== expected) {
        outputData[`contracts.0.insured_objects.${i}.ins_premium`] = actual;
      }
    }

    return outputData;
  }

  static mapRequestToOnesGetQuotationByNumber(quoteResponseFromTWB, quoteRequest, optionalSchema) {
    this.saveToJSON({ quoteResponseFromTWB });
    this.saveToJSON({ quoteRequest });

    let mappedData = JSONMapper.mapValues(
      { quoteResponseFromTWB },
      { quoteRequest },
      optionalSchema ?? JSONLoader.requestToGetQuotationByNumberMapSchema,
    );

    if (!mappedData || Object.keys(mappedData).length === 0) {
      Logger.log('[inf]   Error: mappedData is empty');
      throw new Error();
    }

    const amountKey = JSONMapper.getNestedProperty(mappedData, 'agent_commission').keys.pop();
    const premiumKey = JSONMapper.getNestedProperty(mappedData, 'premium').keys.pop();
    const insuredSumKey = JSONMapper.getNestedProperty(mappedData, 'root_insured_sum').keys.pop();

    const insuredSum = mappedData[insuredSumKey];
    const amount = mappedData[amountKey];
    const premium = mappedData[premiumKey];

    mappedData[insuredSumKey] = Number(insuredSum);
    mappedData[amountKey] = Number(amount);
    mappedData[premiumKey] = Number(premium);

    mappedData = this.passBugsQuoteToOnes(mappedData, quoteResponseFromTWB);

    const requestToOnesGetQuotationByNumberMappedData = JSONMapper.unflattenJSON(mappedData);
    this.saveToJSON({ requestToOnesGetQuotationByNumberMappedData });
    return requestToOnesGetQuotationByNumberMappedData;
  }

  static mapRequestToOnes(getPolicyData, requestData, optionalSchema) {
    this.saveToJSON({ getPolicyData });
    this.saveToJSON({ requestData });

    let mappedData = JSONMapper.mapValues(
      { getPolicyData },
      { requestData },
      optionalSchema ?? JSONLoader.requestToGetPolicyMapSchema,
    );

    if (!mappedData || Object.keys(mappedData).length === 0) {
      Logger.log('[inf]   Error: mappedData is empty');
      throw new Error();
    }

    const mobilePhoneKey = JSONMapper.getNestedProperty(mappedData, 'mobile_phone').keys.pop();
    const amountKey = JSONMapper.getNestedProperty(mappedData, 'amount').keys.pop();
    const premiumKey = JSONMapper.getNestedProperty(mappedData, 'premium').keys.pop();

    const mobilePhone = mappedData[mobilePhoneKey];
    const amount = mappedData[amountKey];
    const premium = mappedData[premiumKey];

    mappedData[mobilePhoneKey] = `+${mobilePhone}`;
    mappedData[amountKey] = Number(amount);
    mappedData[premiumKey] = Number(premium);

    mappedData = this.passBugsQuote(mappedData, getPolicyData);
    mappedData = this.passBugsTWB(mappedData, getPolicyData);

    const requestToOnesMappedData = JSONMapper.unflattenJSON(mappedData);
    this.saveToJSON({ requestToOnesMappedData });
    return requestToOnesMappedData;
  }

  static mapESBDToOnes(getPolicyData, getContractByNumberData, optionalSchema) {
    this.saveToJSON({ getPolicyData });

    let mappedData = JSONMapper.mapValues(
      { getPolicyData },
      { getContractByNumberData },
      optionalSchema ?? JSONLoader.getContractByNumberToGetPolicyMapSchema,
    );

    mappedData = this.passBugsTWB(mappedData, getPolicyData);
    mappedData = this.passBugsESBD(mappedData, getPolicyData);

    const ESBDToOnesMappedData = JSONMapper.unflattenJSON(mappedData);
    this.saveToJSON({ ESBDToOnesMappedData });
    this.saveToJSON({ getContractByNumberData });
    return ESBDToOnesMappedData;
  }

  static filterClients(clients, options = {}) {
    const { isResident } = options;
    const { hasPassport } = options;
    const { hasDriverLicence } = options;
    const { isUnderSixtyYearsOld } = options;
    const { isJuridical } = options;
    let filteredClients = [...clients];

    filteredClients = filteredClients.filter((client) => {
      if (isResident !== undefined) {
        return isResident ? client.resident_bool : !client.resident_bool;
      }

      return true;
    });

    filteredClients = filteredClients.filter((client) => {
      if (hasDriverLicence !== undefined) {
        return hasDriverLicence ? client.driving_license : !client.driving_license;
      }

      return true;
    });

    filteredClients = filteredClients.filter((client) => {
      if (hasPassport !== undefined) {
        const hasLetter = /[a-zA-Z]/.test(client.document_number);
        return hasPassport
          ? client.document_type_id === 11 && hasLetter
          : client.document_type_id !== 11;
      }

      return true;
    });

    filteredClients = filteredClients.filter((client) => {
      if (isUnderSixtyYearsOld !== undefined) {
        return isUnderSixtyYearsOld
          ? moment(client.born) > moment().subtract(60, 'years')
          : moment(client.born) <= moment().subtract(60, 'years');
      }

      return true;
    });

    filteredClients = filteredClients.filter((client) => {
      if (isJuridical !== undefined) {
        return isJuridical ? !client.natural_person_bool : client.natural_person_bool;
      }

      return true;
    });

    return filteredClients;
  }
}

module.exports = DataUtils;
