const geographySelect = document.querySelector("#geography");
const populationSelect = document.querySelector("#population");
const chartContainer = document.querySelector("#chart");
const statusMessage = document.querySelector("#status");

const colors = {
  homeowners: "rgb(178, 184, 190)",
  renters: "#F68A33"
};

async function main() {
  // Read the CSV and give its columns shorter names.
  const loadedData = await d3.csv("Linguistic_Isolation_Ancestry.csv", row => ({
    geography: row.Geography.trim(),
    population: row.Population.trim(),
    rank: Number(row.RANK),
    ancestry: row.Ancestry.trim(),
    value: Number(row["Percent Linguistically Isolated"]),
  }));

  // Only draw rows with both percentages available.
  const data = loadedData.filter(d =>
    d.geography !=="" &&
    d.population != "" &&
    d.ancestry !=="" && 
    d.value !== null 

  );

  console.log("Rows loaded:", loadedData.length);
  console.log("Rows available to chart:", data.length);

  // Add choices to a dropdown.
  function fillDropdown(select, values) {
    select.replaceChildren();

    for (const value of values) {
      select.add(new Option(value, value));
    }
  }

  // Set removes repeated geography names.
  const geographies = [...new Set(data.map(d => d.geography))]
    .sort((a, b) => {
      if (a === b) return 0;
      if (a === "Bay Area") return 1;
      if (b === "Bay Area") return -1;
      return a.localeCompare(b);
    });

  fillDropdown(geographySelect, geographies);

  // Show population groups available in the selected geography.
  function updatePopulations() {
    const previousSelection = populationSelect.value;

    const populations = [...new Set(
      data
        .filter(d => d.geography === geographySelect.value)
        .map(d => d.population)
    )].sort();

    fillDropdown(populationSelect, populations);

    // Keep the current population choice when it is still available.
    if (populations.includes(previousSelection)) {
      populationSelect.value = previousSelection;
    }
  }

function updateChart() {
const filteredData = data
    .filter(d =>
    d.geography === geographySelect.value &&
    d.population === populationSelect.value
    )
    .sort((a, b) => a.rank - b.rank);

drawChart(filteredData);
}

geographySelect.addEventListener("change", () => {
updatePopulations();
updateChart();
});

populationSelect.addEventListener("change", updateChart);

window.addEventListener("resize", updateChart);

updatePopulations();
updateChart();
}

main().catch(error => {
status.textContent =
"The chart could not load. Check Linguistic_Isolation_Ancestry.csv and the browser console.";
console.error(error);

});

function drawChart(data) {
  d3.select(chartContainer).selectAll("*").remove();

  const tip = d3.select("#tooltip");
  tip.property("hidden", true);

  statusMessage.textContent = data.length
    ? `${geographySelect.value} · ${populationSelect.value}`
    : "No data available for this selection.";

  if (!data.length) return;

  const populationColors = {
    "Middle Eastern/North African": "#A370C0",
    "Asian American": "#C1CD23",
    "Asian American & Pacific Islander": "#C1CD23",
    "Black": "#F68A33",
    "Latino": "#12B5EA",
    "Mixed/other": "#FDBB30",
    "Pacific Islander": "#43DAED",
    "White": "#BDC7CD"
  };

  const barColor =
  populationColors[populationSelect.value] ?? "#176B78";
  const percent = d3.format(".0%");

  const margin = {
    top: 35,
    right: 25,
    bottom: 210,
    left: 70
  };

  // Allow more horizontal space when there are many ancestry groups.
  const width = Math.max(
    chartContainer.clientWidth,
    margin.left + margin.right + data.length * 90
  );

  const height = 560;
  const baseline = height - margin.bottom;

  const svg = d3.select(chartContainer)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .attr("role", "img")
    .attr(
      "aria-label",
      `Linguistic isolation by ancestry: ${statusMessage.textContent}`
    );

  // Categories now run across the bottom.
  const x = d3.scaleBand()
    .domain(data.map(d => d.ancestry))
    .range([margin.left, width - margin.right])
    .padding(0.3);

  // Values now run vertically.
  // Keeping 0–100% makes selections directly comparable.
  const y = d3.scaleLinear()
    .domain([0, 1])
    .range([baseline, margin.top]);

  // Horizontal gridlines.
  svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(
      d3.axisLeft(y)
        .ticks(5)
        .tickSize(-(width - margin.left - margin.right))
        .tickFormat(() => "")
    )
    .call(g => g.select(".domain").remove())
    .call(g => g.selectAll(".tick line")
      .attr("stroke", "#EEEEEE")
    );

  // Bottom axis: ancestry names.
  const xAxis = svg.append("g")
    .attr("transform", `translate(0, ${baseline})`)
    .call(
      d3.axisBottom(x)
        .tickSize(0)
        .tickPadding(12)
    );

  xAxis.selectAll("text")
    .style("font-family", "inherit")
    .style("font-size", "1rem")
    .style("fill", "#333333")
    .attr("text-anchor", "end")
    .attr("transform", "rotate(-45)");

  xAxis.select(".domain")
    .attr("stroke", "#DDDDDD");

  // Left axis: percentages.
  const yAxis = svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(
      d3.axisLeft(y)
        .ticks(5)
        .tickFormat(d3.format(".0%"))
        .tickSize(0)
        .tickPadding(10)
    );

  yAxis.select(".domain").remove();

  yAxis.selectAll("text")
    .style("font-family", "inherit")
    .style("font-size", "1rem")
    .style("fill", "#555555");

  // One column per ancestry group.
  const bars = svg.selectAll(".column")
    .data(data)
    .join("rect")
    .attr("class", "column")
    .attr("x", d => x(d.ancestry))
    .attr("y", d => y(d.value))
    .attr("width", x.bandwidth())
    .attr("height", d => y(0) - y(d.value))
    .attr("fill", barColor);

  // Percentage labels above the columns.
  svg.selectAll(".value-label")
    .data(data)
    .join("text")
    .attr("class", "value-label")
    .attr("x", d => x(d.ancestry) + x.bandwidth() / 2)
    .attr("y", d => y(d.value) - 10)
    .attr("text-anchor", "middle")
    .style("font-family", "inherit")
    .style("font-size", "1rem")
    .style("font-weight", "600")
    .style("fill", "#222222")
    .style("pointer-events", "none")
    .text(d => percent(d.value));

  // Styled mouseovers, using your existing tooltip element.
  function moveTooltip(event) {
    if (tip.empty()) return;

    const bounds = tip.node().getBoundingClientRect();

    tip
      .style("left", `${Math.max(
        12,
        Math.min(
          event.clientX + 14,
          window.innerWidth - bounds.width - 12
        )
      )}px`)
      .style("top", `${Math.max(
        12,
        Math.min(
          event.clientY + 14,
          window.innerHeight - bounds.height - 12
        )
      )}px`);
  }

  bars
    .on("pointerenter", (event, d) => {
      tip
        .text(
          `${d.ancestry}\n` +
          `${geographySelect.value} · ${populationSelect.value}\n` +
          `Linguistically isolated: ${percent(d.value)}`
        )
        .property("hidden", false);

      moveTooltip(event);
    })
    .on("pointermove", moveTooltip)
    .on("pointerleave pointercancel", () => {
      tip.property("hidden", true);
    });
}