document.addEventListener("DOMContentLoaded", () => {
    const courseGrid = document.getElementById("courseGrid");
    const searchInput = document.getElementById("searchInput");
    const addCourseBtn = document.getElementById("addCourseBtn");

    const storageKey = "ivyportal_teacher_courses";

    // Node.js backend deployed by our team
    const API_URL =
        "https://sdev255-fa26-group-2.onrender.com/api/courses";

    const cards = new Map();
    const courses = new Map();

    let backendConnected = false;

    // =========================================
    // BACKEND CONNECTION STATUS
    // =========================================

    const connectionStatus = document.createElement("p");
    connectionStatus.id = "teacherConnectionStatus";
    connectionStatus.style.margin = "0 0 12px";
    connectionStatus.style.fontSize = "0.9rem";

    courseGrid.before(connectionStatus);

    function setStatus(message) {
        connectionStatus.textContent = message;
    }

    // =========================================
    // BACKEND COURSE DATA
    // =========================================

    // Convert frontend course fields to MongoDB fields
    function toBackendCourse(course) {
        return {
            course_code: course.code,
            title: course.title,
            description: course.description,
            credits: course.credits
        };
    }

    // Convert MongoDB course fields to frontend fields
    function fromBackendCourse(course) {
        return {
            id: String(course._id),
            code: course.course_code || "",
            title: course.title || "",
            description: course.description || "",
            credits: course.credits ?? null
        };
    }

    // Send requests to the existing Node.js API
    async function backendRequest(path = "", options = {}) {
        const response = await fetch(API_URL + path, {
            ...options,
            signal: AbortSignal.timeout(30000)
        });

        if (!response.ok) {
            const details = await response.text();

            throw new Error(
                `API error ${response.status}: ${details}`
            );
        }

        // PUT and DELETE return no JSON content
        if (response.status === 204) {
            return null;
        }

        return response.json();
    }

    // =========================================
    // COURSE CREDIT HOURS
    // =========================================

    // Find an existing credit-hours element
    function findCreditsElement(card) {
        const labeledElement = card.querySelector(
            ".course-credits"
        );

        if (labeledElement) {
            return labeledElement;
        }

        // Locate existing "3.0 Credits" text in HTML cards
        const elements = card.querySelectorAll(
            "p, span, div, small"
        );

        for (const element of elements) {
            const text = element.textContent.trim();

            if (
                element.children.length === 0 &&
                /^\d+(\.\d+)?\s+Credits?$/i.test(text)
            ) {
                element.classList.add("course-credits");
                return element;
            }
        }

        return null;
    }

    // Read credit hours from an existing HTML card
    function readCreditsFromCard(card) {
        const element = findCreditsElement(card);

        if (!element) {
            return null;
        }

        const number = parseFloat(element.textContent);

        return Number.isFinite(number) ? number : null;
    }

    // Display credit hours on a course card
    function updateCredits(card, course) {
        let creditsElement = findCreditsElement(card);

        if (!creditsElement) {
            creditsElement = document.createElement("p");
            creditsElement.className = "course-credits";

            const description = card.querySelector(
                ".course-desc"
            );

            if (description) {
                description.insertAdjacentElement(
                    "afterend",
                    creditsElement
                );
            } else {
                card.appendChild(creditsElement);
            }
        }

        if (
            course.credits !== null &&
            course.credits !== undefined &&
            Number.isFinite(Number(course.credits))
        ) {
            creditsElement.textContent =
                Number(course.credits).toFixed(1) +
                " Credits";
        } else {
            creditsElement.textContent =
                "Credit hours not set";
        }
    }

    // =========================================
    // EXISTING COURSE MANAGEMENT
    // =========================================

    // Read courses originally written in teacher.html
    const originalCards = [
        ...courseGrid.querySelectorAll(".course-card")
    ];

    originalCards.forEach((card, index) => {
        const id = "original-" + index;

        cards.set(id, card);

        courses.set(id, {
            id,
            code: card.querySelector(
                ".course-code"
            ).textContent.trim(),

            title: card.querySelector(
                ".course-title"
            ).textContent.trim(),

            description: card.querySelector(
                ".course-desc"
            ).textContent.trim(),

            credits: readCreditsFromCard(card)
        });
    });

    // Save changes locally if backend is unavailable
    function saveCourses() {
        try {
            localStorage.setItem(
                storageKey,
                JSON.stringify([...courses.values()])
            );
        } catch (error) {
            alert("Could not save course changes.");
            console.error(error);
        }
    }

    // Update all information displayed on a card
    function updateCard(card, course) {
        card.querySelector(".course-code").textContent =
            course.code;

        card.querySelector(".course-title").textContent =
            course.title;

        card.querySelector(".course-desc").textContent =
            course.description;

        updateCredits(card, course);
    }

    // =========================================
    // CREATE / EDIT COURSE PROMPTS
    // =========================================

    function getCourseInformation(existing = {}) {
        const code = prompt(
            "Enter course code:",
            existing.code || ""
        );

        if (code === null) return null;

        const title = prompt(
            "Enter course title:",
            existing.title || ""
        );

        if (title === null) return null;

        const description = prompt(
            "Enter course description:",
            existing.description || ""
        );

        if (description === null) return null;

        // NEW: Credit hours prompt
        const creditsInput = prompt(
            "Enter credit hours:",
            existing.credits ?? "3"
        );

        if (creditsInput === null) return null;

        const credits = Number(creditsInput);

        if (
            !code.trim() ||
            !title.trim() ||
            !description.trim() ||
            !creditsInput.trim() ||
            !Number.isFinite(credits) ||
            credits < 0
        ) {
            alert(
                "Please enter valid information for all fields."
            );
            return null;
        }

        return {
            code: code.trim(),
            title: title.trim(),
            description: description.trim(),
            credits: credits
        };
    }

    // =========================================
    // MANAGE COURSE DROPDOWN
    // =========================================

    function addManageMenu(card, id) {
        const menu = document.createElement("details");
        menu.className = "course-menu";

        menu.innerHTML = `
            <summary>Manage Course ▾</summary>
            <div class="course-menu-items">
                <button type="button" class="edit-course">
                    Edit Course
                </button>
                <button type="button" class="remove-course">
                    Remove Course
                </button>
            </div>
        `;

        const editButton = menu.querySelector(
            ".edit-course"
        );

        const removeButton = menu.querySelector(
            ".remove-course"
        );

        // =====================================
        // EDIT COURSE - PUT REQUEST
        // =====================================

        editButton.addEventListener("click", async () => {
            const current = courses.get(id);

            if (!current) return;

            const updated = getCourseInformation(current);

            if (!updated) return;

            editButton.disabled = true;

            try {
                // Save edits to MongoDB
                if (backendConnected) {
                    await backendRequest(
                        "/" + encodeURIComponent(id),
                        {
                            method: "PUT",
                            headers: {
                                "Content-Type":
                                    "application/json"
                            },
                            body: JSON.stringify(
                                toBackendCourse(updated)
                            )
                        }
                    );
                }

                const course = {
                    ...current,
                    ...updated
                };

                courses.set(id, course);
                updateCard(card, course);

                if (!backendConnected) {
                    saveCourses();
                }

                menu.open = false;
                filterCourses();

            } catch (error) {
                console.error(
                    "Unable to edit course:",
                    error
                );

                alert(
                    "Could not update the course on the backend."
                );

            } finally {
                editButton.disabled = false;
            }
        });

        // =====================================
        // REMOVE COURSE - DELETE REQUEST
        // =====================================

        removeButton.addEventListener(
            "click",
            async () => {
                const course = courses.get(id);

                if (!course) return;

                if (!confirm(`Remove "${course.title}"?`)) {
                    return;
                }

                removeButton.disabled = true;

                try {
                    if (backendConnected) {
                        await backendRequest(
                            "/" + encodeURIComponent(id),
                            {
                                method: "DELETE"
                            }
                        );
                    }

                    courses.delete(id);
                    cards.delete(id);
                    card.remove();

                    if (!backendConnected) {
                        saveCourses();
                    }

                } catch (error) {
                    console.error(
                        "Unable to remove course:",
                        error
                    );

                    alert(
                        "Could not remove the course from the backend."
                    );

                } finally {
                    removeButton.disabled = false;
                }
            }
        );

        const enrollment = card.querySelector(
            ".teacher-action-group"
        );

        if (enrollment) {
            card.insertBefore(menu, enrollment);
        } else {
            card.appendChild(menu);
        }
    }

    // =========================================
    // CREATE COURSE CARDS
    // =========================================

    function createCard(course) {
        const card = document.createElement("div");
        card.className = "course-card";

        card.innerHTML = `
            <div>
                <div class="course-code"></div>
                <h2 class="course-title"></h2>
                <p class="course-desc"></p>
                <p class="course-credits"></p>
            </div>

            <div class="teacher-action-group">
                <input
                    type="text"
                    placeholder="Student ID or Email"
                >

                <button
                    type="button"
                    class="btn-primary enroll-btn"
                >
                    Enroll Student
                </button>
            </div>
        `;

        updateCard(card, course);

        // Keep existing student enrollment demo
        card.querySelector(".enroll-btn")
            .addEventListener("click", () => {
                const input = card.querySelector(
                    ".teacher-action-group input"
                );

                if (!input.value.trim()) {
                    alert(
                        "Please enter a student ID or email first."
                    );
                    return;
                }

                alert(
                    `Enrolled "${input.value}" into the course!`
                );

                input.value = "";
            });

        courseGrid.appendChild(card);

        return card;
    }

    function addCourseToPage(course) {
        courses.set(course.id, course);

        const card = createCard(course);

        cards.set(course.id, card);

        addManageMenu(card, course.id);
    }

    // =========================================
    // SEARCH COURSES
    // =========================================

    function filterCourses() {
        const term = searchInput.value.toLowerCase();

        cards.forEach(card => {
            const text = card.textContent.toLowerCase();

            card.style.display = text.includes(term)
                ? "flex"
                : "none";
        });
    }

    searchInput.addEventListener(
        "input",
        filterCourses
    );


    // RESTORE LOCAL COURSES

    try {
        const saved = localStorage.getItem(storageKey);

        if (saved !== null) {
            const storedCourses = JSON.parse(saved);

            if (Array.isArray(storedCourses)) {
                courses.clear();

                storedCourses.forEach(course => {
                    courses.set(course.id, course);
                });
            }
        }
    } catch (error) {
        console.error(
            "Unable to load saved courses:",
            error
        );
    }

    // Restore original course cards
    originalCards.forEach((card, index) => {
        const id = "original-" + index;

        if (!courses.has(id)) {
            card.remove();
            cards.delete(id);
        } else {
            const course = courses.get(id);

            // Preserve original credit hours
            // for older local storage records
            if (
                course.credits === undefined ||
                course.credits === null
            ) {
                course.credits =
                    readCreditsFromCard(card);
            }

            updateCard(card, course);
            addManageMenu(card, id);
        }
    });

    // Restore locally created courses
    courses.forEach((course, id) => {
        if (!cards.has(id)) {
            addCourseToPage(course);
        }
    });


    // CREATE COURSE - POST REQUEST

    addCourseBtn.addEventListener(
        "click",
        async () => {
            const information =
                getCourseInformation();

            if (!information) return;

            addCourseBtn.disabled = true;

            try {
                let course;

                if (backendConnected) {
                    // Save the new course to MongoDB
                    const saved =
                        await backendRequest("", {
                            method: "POST",
                            headers: {
                                "Content-Type":
                                    "application/json"
                            },
                            body: JSON.stringify(
                                toBackendCourse(information)
                            )
                        });

                    if (!saved || !saved._id) {
                        throw new Error(
                            "Backend did not return a course ID."
                        );
                    }

                    course = fromBackendCourse(saved);

                } else {
                    // Local demo mode
                    const id =
                        "new-" +
                        Date.now() +
                        "-" +
                        Math.random()
                            .toString(36)
                            .slice(2);

                    course = {
                        id,
                        ...information
                    };
                }

                addCourseToPage(course);

                if (!backendConnected) {
                    saveCourses();
                }

                filterCourses();

            } catch (error) {
                console.error(
                    "Unable to create course:",
                    error
                );

                alert(
                    "Could not create the course on the backend."
                );

            } finally {
                addCourseBtn.disabled = false;
            }
        }
    );


    // LOAD COURSES FROM DATABASE

    async function initializeBackend() {
        setStatus("Checking backend connection...");

        addCourseBtn.disabled = true;

        try {
            // GET request to retrieve all courses
            const backendCourses =
                await backendRequest();

            if (!Array.isArray(backendCourses)) {
                throw new Error(
                    "Courses API did not return an array."
                );
            }

            if (
                backendCourses.some(
                    course => !course._id
                )
            ) {
                throw new Error(
                    "A backend course was missing its ID."
                );
            }

            // Replace local demo cards with database cards
            courseGrid.replaceChildren();

            cards.clear();
            courses.clear();

            backendConnected = true;

            backendCourses.forEach(rawCourse => {
                const course =
                    fromBackendCourse(rawCourse);

                addCourseToPage(course);
            });

            setStatus(
                "Connected to backend — changes are saved " +
                "to the database."
            );

            filterCourses();

        } catch (error) {
            console.error(
                "Backend connection error:",
                error
            );

            backendConnected = false;

            setStatus(
                "Backend unavailable — local demo mode. " +
                "Changes save only in this browser " +
                "and do not sync to the database."
            );

        } finally {
            addCourseBtn.disabled = false;
        }
    }


    // INITIAL PAGE LOAD

    filterCourses();
    initializeBackend();
});