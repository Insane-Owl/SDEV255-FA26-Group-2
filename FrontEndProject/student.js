document.addEventListener("DOMContentLoaded", () => {
    const courseGrid = document.getElementById("courseGrid");
    const searchInput = document.getElementById("searchInput");

    const API_URL =
        "https://sdev255-fa26-group-2.onrender.com/api/courses";

    if (!courseGrid) {
        console.error("Student course grid was not found.");
        return;
    }

    // Copy an original card to preserve the existing design
    const cardTemplate = courseGrid
        .querySelector(".course-card")
        ?.cloneNode(true);

    // Show the database connection status
    const status = document.createElement("p");
    status.id = "studentConnectionStatus";
    status.style.margin = "0 0 12px";
    status.style.fontSize = "0.9rem";
    status.setAttribute("role", "status");

    courseGrid.before(status);

    function setStatus(message) {
        status.textContent = message;
    }

    // Find or create the credit-hours display
    function creditElement(card) {
        const known = card.querySelector(".course-credits");

        if (known) return known;

        const existing = [
            ...card.querySelectorAll("p, span, div, small")
        ].find(element =>
            element.children.length === 0 &&
            /^\s*\d+(?:\.\d+)?\s+Credits?\s*$/i.test(
                element.textContent
            )
        );

        if (existing) {
            existing.classList.add("course-credits");
            return existing;
        }

        const added = document.createElement("p");
        added.className = "course-credits";

        const description = card.querySelector(".course-desc");

        if (description) {
            description.insertAdjacentElement(
                "afterend",
                added
            );
        } else {
            card.appendChild(added);
        }

        return added;
    }

    // Create student course cards using database information
    function makeCourseCard(course) {
        if (!cardTemplate) {
            throw new Error("No original course card found.");
        }

        const card = cardTemplate.cloneNode(true);

        // Prevent duplicate HTML IDs
        if (card.id) card.removeAttribute("id");

        card.querySelectorAll("[id]").forEach(element => {
            element.removeAttribute("id");
        });

        const code = card.querySelector(".course-code");
        const title = card.querySelector(".course-title");
        const description = card.querySelector(".course-desc");
        const registerButton = card.querySelector(".register-btn");

        if (!code || !title || !description || !registerButton) {
            throw new Error(
                "A course card is missing a required element."
            );
        }

        // Display course information from MongoDB
        code.textContent =
            course.course_code || "Course code not set";

        title.textContent =
            course.title || "Untitled Course";

        description.textContent =
            course.description || "No description available.";

        // Display credit hours
        const credits = Number(course.credits);

        creditElement(card).textContent =
            course.credits !== null &&
            course.credits !== undefined &&
            Number.isFinite(credits)
                ? `${credits.toFixed(1)} Credits`
                : "Credit hours not set";

        // Keep registration as a frontend demonstration
        registerButton.type = "button";
        registerButton.disabled = false;
        registerButton.textContent = "Register for Course";
        registerButton.removeAttribute("onclick");

        registerButton.addEventListener("click", () => {
            registerButton.textContent = "Registered ✓";
            registerButton.disabled = true;

            alert(
                "Registration is a frontend demonstration only. " +
                "No enrollment was saved to the database."
            );
        });

        return card;
    }

    // Search courses by code, title, or description
    function filterCourses() {
        const search = (searchInput?.value || "")
            .trim()
            .toLowerCase();

        courseGrid.querySelectorAll(".course-card")
            .forEach(card => {
                const text = [
                    ".course-code",
                    ".course-title",
                    ".course-desc"
                ].map(selector =>
                    card.querySelector(selector)?.textContent || ""
                ).join(" ").toLowerCase();

                card.style.display = text.includes(search)
                    ? ""
                    : "none";
            });
    }

    if (searchInput) {
        searchInput.addEventListener("input", filterCourses);
    }

    // Load all courses from the deployed Node.js backend
    async function loadCourses() {
        setStatus("Loading courses from the backend...");

        try {
            const response = await fetch(API_URL, {
                signal: AbortSignal.timeout(45000)
            });

            if (!response.ok) {
                throw new Error(
                    `Courses API returned HTTP ${response.status}`
                );
            }

            const backendCourses = await response.json();

            if (!Array.isArray(backendCourses)) {
                throw new Error(
                    "Courses API did not return an array."
                );
            }

            // Prepare the cards before replacing sample courses
            const newCards = backendCourses.map(makeCourseCard);

            // Display only courses from MongoDB
            courseGrid.replaceChildren(...newCards);

            if (newCards.length === 0) {
                setStatus(
                    "Connected to backend — " +
                    "no courses are available yet."
                );
            } else {
                setStatus(
                    "Connected to backend — showing " +
                    newCards.length +
                    " database course(s). " +
                    "Registration buttons are demo-only."
                );
            }

            filterCourses();

        } catch (error) {
            console.error("Student course API error:", error);

            // Leave the existing HTML sample cards visible
            setStatus(
                "Backend unavailable — showing sample courses " +
                "from this page. These are not live database courses."
            );

            filterCourses();
        }
    }

    // Start loading courses when student.html opens
    loadCourses();
});