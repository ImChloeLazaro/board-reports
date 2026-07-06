const calculateTradingIncome = (trades) => {
    return trades.reduce((total, trade) => total + trade.income, 0); 
}

const calculateCostOfSales = (sales) => {
    return sales.reduce((total, sale) => total + sale.cost, 0);
}

const calculateOtherIncome = (otherIncomes) => {
    return otherIncomes.reduce((total, income) => total + income.amount, 0);
}

const calculateOperatingExpenses = (expenses) => {
    return expenses.reduce((total, expense) => total + expense.amount, 0);
}

const calculateGrossProfit = (tradingIncome, costOfSales) => {
    return tradingIncome - costOfSales;
}

const calculateNetProfit = (grossProfit, otherIncome, operatingExpenses) => {   
    return grossProfit + otherIncome - operatingExpenses;
}




