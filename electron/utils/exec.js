const { exec } = require('child_process');
const util = require('util');

// 将 exec 转换为 Promise 版本
const execPromise = util.promisify(exec);

module.exports = {
    execPromise
}; 