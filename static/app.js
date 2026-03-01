import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";


const colors = [
  "#E69F00", // orange
  "#56B4E9", // light blue
  "#009E73", // green
  "#F0E442", // yellow
  "#0072B2", // dark blue
  "#D55E00", // red / burnt orange
  "#CC79A7", // pink / magenta
  "#999999"  // gray
];


const dims = {
  svg: { height: 500, width: 800, pad: 100 },
};
dims.title = {
  x: (dims.svg.width + dims.svg.pad) / 2,
  y: dims.svg.pad / 2
};
dims.legend = {
  x: dims.svg.width - 100,
  y: dims.svg.pad / 4
};


/**
 * Calculate loan repayment schedule month by month
 * @param {number} principal - total loan amount
 * @param {number} annualRate - annual interest rate (e.g., 0.05 for 5%)
 * @param {number} years - number of years for loan
 * @returns {Array} - [{month, principalOwed, interestPaid, cumulativePaid}]
 */
function loanSchedule(principal, annualRate, years) {
  const months = years * 12;
  const monthlyRate = annualRate / 12;

  // Standard fixed monthly payment formula:
  const rawMonthlyPayment = (principal * monthlyRate) / 
    (1 - Math.pow(1 + monthlyRate, -months));
  const monthlyPayment = parseFloat(rawMonthlyPayment.toFixed(2));

  const schedule = [];
  let remainingPrincipal = principal;
  let cumulativePaid = 0;
  let cumulativePrincipalPaid = 0;
  let cumulativeInterestPaid = 0;

  for (let month = 1; month <= months; month++) {
    let interest = parseFloat(
      (remainingPrincipal * monthlyRate).toFixed(2)
    );
    cumulativeInterestPaid += interest;

    let paidThisMonth;
    let principalPaid;

    if (month < months) {
      principalPaid = parseFloat((monthlyPayment - interest).toFixed(2));
      remainingPrincipal -= principalPaid;
      remainingPrincipal = parseFloat(remainingPrincipal.toFixed(2));
      paidThisMonth = monthlyPayment;
    } else if (month === months) {
      principalPaid = remainingPrincipal;
      paidThisMonth = parseFloat((principalPaid + interest).toFixed(2));
      remainingPrincipal = 0;
    }

    cumulativePaid += paidThisMonth;
    cumulativePrincipalPaid += principalPaid;

    schedule.push({
      month,
      principalRemaining: remainingPrincipal,
      interestPaid: interest,
      interestPaidCum: parseFloat(cumulativeInterestPaid.toFixed(2)),
      principalPaid: principalPaid,
      principalPaidCum: parseFloat(cumulativePrincipalPaid.toFixed(2)),
      paidMonth: paidThisMonth,
      paidMonthCum: parseFloat(cumulativePaid.toFixed(2))
    });
  };

  return {
    terms: {
      principal: principal,
      annualRate: annualRate,
      years: years,
      monthlyPayment: monthlyPayment,
      totalPaid: parseFloat(cumulativePaid.toFixed(2))
    },
    schedule: schedule
  };
};

function setupChart(element_id, title, loan) {
  const container = d3.select(element_id);
  container.selectAll("*").remove();

  const svg = container.append('svg')
    .attr('width', dims.svg.width + dims.svg.pad * 2)
    .attr('height', dims.svg.height + dims.svg.pad * 2);

  const xScale = d3.scaleLinear()
    .domain([1, loan.schedule.length])
    .range([0, dims.svg.width]);

  const yScale = d3.scaleLinear()
    .domain([0, loan.terms.totalPaid])
    .range([dims.svg.height, 0]);

  svg.append('g')
    .attr(
      'transform', 
      `translate(${dims.svg.pad}, ${dims.svg.height+dims.svg.pad})`
    )
    .call(d3.axisBottom(xScale));

  svg.append('g')
    .attr(
      'transform', 
      `translate(${dims.svg.pad},${dims.svg.pad})`
    )
    .call(d3.axisLeft(yScale));

  svg.append('g')
    .append('text')
    .text(title)
    .attr('x', dims.title.x)
    .attr('y', dims.title.y)
    .attr('text-anchor', 'middle')
    .attr('font-weight', 'bold');
  
  return {
    svg: svg,
    xScale: xScale,
    yScale: yScale
  };
};


function addLegend(svg, labels) {
  const legend = svg.append("g")
    .attr('transform', `translate(${dims.legend.x}, ${dims.legend.y})`);

  labels.forEach((label, i) => {
    const legendRow = legend.append("g")
      .attr("transform", `translate(0, ${i * 25})`);

    legendRow.append("rect")
      .attr("width", 18)
      .attr("height", 18)
      .attr("fill", colors[i])
      .attr("opacity", 0.7);

    legendRow.append("text")
      .attr("x", 24) // space between box and text
      .attr("y", 14) // vertical align
      .text(label);
  });
};


function drawLineChart(loan) {
  const chart = setupChart(
    '#line-chart', 
    'Total paid back vs remaining principal',
    loan
  );

  const remainingPrincipalLine = d3.line()
    .x(d => chart.xScale(d.month))
    .y(d => chart.yScale(d.principalRemaining));

  const totalPaidLine = d3.line()
    .x(d => chart.xScale(d.month))
    .y(d => chart.yScale(d.paidMonthCum))

  chart.svg.append('g')
    .attr('transform', `translate(${dims.svg.pad},${dims.svg.pad})`)
    .append("path")
    .datum(loan.schedule)
    .attr("d", remainingPrincipalLine)
    .attr("stroke", colors[0])
    .attr("fill", "none")
    .attr("stroke-width", 2);

  chart.svg.append('g')
    .attr('transform', `translate(${dims.svg.pad},${dims.svg.pad})`)
    .append("path")
    .datum(loan.schedule)
    .attr("d", totalPaidLine)
    .attr("stroke", colors[1])
    .attr("fill", "none")
    .attr("stroke-width", 2);

  addLegend(chart.svg, ["Principal remaining", "Total paid"]);
};


function drawAreaChart(loan) {
  const chart = setupChart(
    '#area-chart', 
    'Payment towards interest vs amount owed',
    loan
  );

  const stack = d3.stack()
    .keys(["principalPaidCum", "interestPaidCum"]);
  
  const series = stack(loan.schedule);

  const area = d3.area()
    .x((d, i) => chart.xScale(loan.schedule[i].month))
    .y0(d => chart.yScale(d[0]))
    .y1(d => chart.yScale(d[1]));

  chart.svg.append('g')
    .attr('transform', `translate(${dims.svg.pad},${dims.svg.pad})`)
    .selectAll("path")
    .data(series)
    .enter()
    .append("path")
    .attr("d", area)
    .attr("fill", (d, i) => colors[i])
    .attr("stroke", "none")
    .attr("opacity", 0.7);

  addLegend(chart.svg, ["Principal paid", "Interest paid"]);
};

function getUserInput() {
  const input = {
    loanAmount: parseFloat(document.getElementById('loanAmount').value),
    interestRate: parseFloat(document.getElementById('interestRate').value)/100,
    loanTerm: parseFloat(document.getElementById('loanTerm').value)
  };

  if (isNaN(input.loanAmount) || isNaN(input.interestRate) || isNaN(input.loanTerm)) {
    alert("Please fill in all fields before calculating.");
    return null;
  };

  return input;
};

function showOutput(loan) {
  const outputArea = d3.select("#output");
  outputArea.selectAll("*").remove();

  outputArea.append('p')
    .text(`Borrowed: ${loan.terms.principal}$`)
  outputArea.append('p')
    .text(`Monthly payment: ${loan.terms.monthlyPayment}$`)
  outputArea.append('p')
    .text(`Total paid back: ${loan.terms.totalPaid}$`)
};

function runVisualiser() {
  const params = getUserInput();
  if (!params) return;
  const loan = loanSchedule(params.loanAmount, params.interestRate, params.loanTerm);
  showOutput(loan);
  drawAreaChart(loan);
  drawLineChart(loan);
};

document.getElementById("calculateBtn").addEventListener("click", function (event) {
  event.preventDefault();
  runVisualiser();
});

const container = document.getElementById('main-container');
container.style.maxWidth = `${dims.svg.width + dims.svg.pad * 2}px`;
