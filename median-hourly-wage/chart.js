const geographySelect = document.querySelector("#geography");
const populationSelect = document.querySelector("#population");
const chartContainer = document.querySelector("#chart");
const statusMessage = document.querySelector("#status");

const colors = {
  wage1990: "rgb(178, 184, 190)",
  wage2024: "#F68A33"
};

function parseNumber(value) {
  const text = String(value ?? "").trim();

  if (text === "") return null;

  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
let loadedWageValues = [];

async function main() {
  // Read the CSV and give its columns shorter names.
  const loadedData = await d3.csv("Median_Hourly_Wage_Ancestry.csv", row => ({
    geography: row.Geography.trim(),
    population: row.Population.trim(),
    rank: Number(row.RANK),
    ancestry: row.Ancestry.trim(),
    wage1990: parseNumber(row["wage1990"]),
    wage2024: parseNumber(row["wage2024"])
  }));



  // Only draw rows with both percentages available.
  const data = loadedData.filter(d =>
    d.geography !=="" &&
    d.population != "" &&
    d.ancestry !=="" && 
    (d.wage1990 !== null || d.wage2024 !==null) 

  );
  
  loadedWageValues = data.flatMap(d =>
    [d.wage1990, d.wage2024].filter(value => value !== null)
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
"The chart could not load. Check Median_Hourly_Wage_Ancestry.csv and the browser console.";
console.error(error);

});
function drawChart(data) {
  d3.select(chartContainer).selectAll("*").remove();

  const tip = d3.select("#tooltip");
  tip.property("hidden", true);

  statusMessage.textContent = data.length
    ? `${geographySelect.value} · ${populationSelect.value}`
    : "No data available for this selection.";

  // Remove the previous legend when changing selections.
  d3.select("#wage-legend").remove();

  if (!data.length) return;

  const populationColors = {
    "All": "#A370C0",
    "Asian American": "#C1CD23",
    "Asian American & Pacific Islander": "#C1CD23",
    "Black": "#F68A33",
    "Latino": "#12B5EA",
    "Mixed/other": "#FDBB30",
    "Native American": "#EE2B74",
    "Pacific Islander": "#43DAED",
    "White": "#BDC7CD"
  };

  const baseColor =
    populationColors[populationSelect.value] ?? "#176B78";

  const series = [
    {
      year: "1990",
      key: "wage1990",
      color: d3.interpolateRgb(baseColor, "#FFFFFF")(0.55)
    },
    {
      year: "2024",
      key: "wage2024",
      color: baseColor
    }
  ];

  const dollars = d3.format("$,.0f");

  // Create a legend using the same colors as the bars.
  const legend = d3.select(chartContainer.parentNode)
    .insert("div", "#chart")
    .attr("id", "wage-legend")
    .attr("class", "legend");

  const legendItems = legend.selectAll(".legend-item")
    .data(series)
    .join("span")
    .attr("class", "legend-item");

  legendItems.append("span")
    .attr("class", "swatch")
    .style("background-color", d => d.color);

  legendItems.append("span")
    .text(d => d.year);

  const margin = {
    top: 35,
    right: 30,
    bottom: 180,
    left: 25
  };

  const width = Math.max(
    chartContainer.clientWidth,
    margin.left + margin.right + data.length * 150
  );

  const height = 600;
  const baseline = height - margin.bottom;

  const svg = d3.select(chartContainer)
    .append("svg")
    .attr("width", width)
    .attr("height", height)
    .attr("role", "img")
    .attr(
      "aria-label",
      `Median hourly wage by ancestry, 1990 and 2024: ` +
      statusMessage.textContent
    );

  // Allocate space to each ancestry group.
  const x = d3.scaleBand()
    .domain(data.map(d => d.ancestry))
    .range([margin.left, width - margin.right])
    .padding(0.25);

  // Allocate two side-by-side positions within each group.
  const xYear = d3.scaleBand()
    .domain(series.map(d => d.year))
    .range([0, x.bandwidth()])
    .padding(0.08);

  // Use the full dataset so the scale stays fixed across filters.
  const maximumWage = d3.max(
    loadedWageValues
  ) ?? 1;

  const y = d3.scaleLinear()
    .domain([0, Math.max(1, maximumWage)])
    .nice()
    .range([baseline, margin.top]);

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

  // Convert each ancestry row into up to two bars.
  const barData = data.flatMap(row =>
    series
      .filter(s => row[s.key] !== null)
      .map(s => ({
        ancestry: row.ancestry,
        year: s.year,
        value: row[s.key],
        color: s.color
      }))
  );

  const bars = svg.selectAll(".column")
    .data(barData)
    .join("rect")
    .attr("class", "column")
    .attr("x", d => x(d.ancestry) + xYear(d.year))
    .attr("y", d => y(d.value))
    .attr("width", xYear.bandwidth())
    .attr("height", d => y(0) - y(d.value))
    .attr("fill", d => d.color);

  svg.selectAll(".value-label")
    .data(barData)
    .join("text")
    .attr("class", "value-label")
    .attr("x", d =>
      x(d.ancestry) + xYear(d.year) + xYear.bandwidth() / 2
    )
    .attr("y", d => y(d.value) - 8)
    .attr("text-anchor", "middle")
    .style("font-family", "inherit")
    .style("font-size", "1rem")
    .style("font-weight", "600")
    .style("fill", "#222222")
    .style("pointer-events", "none")
    .text(d => dollars(d.value));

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
          `${d.year}: ${dollars(d.value)} per hour`
        )
        .property("hidden", false);

      moveTooltip(event);
    })
    .on("pointermove", moveTooltip)
    .on("pointerleave pointercancel", () => {
      tip.property("hidden", true);
    });
}