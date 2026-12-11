document.addEventListener("DOMContentLoaded", async function () {
    const form = document.getElementById("signupForm");
    const memberTable = document.getElementById("membersTableBody");
    const submitButton = document.getElementById("memberSubmit");
    let members = [];
    let editIndex = -1;

    const requestedClub = new URLSearchParams(window.location.search).get("club");
    if (requestedClub) {
        const options = document.getElementById("club").options;
        for (let i = 0; i < options.length; i++) {
            if (options[i].value === requestedClub) {
                document.getElementById("club").value = requestedClub;
            }
        }
    }

    function resetForm() {
        form.reset();
        editIndex = -1;
        submitButton.textContent = "Sign Up";
    }

    function displayMembers() {
        memberTable.innerHTML = "";
        if (members.length === 0) {
            ClubPortal.emptyRow($(memberTable), 7, "No members yet. Add the first member using the form.");
            return;
        }

        members.forEach(function (member, index) {
            const row = document.createElement("tr");
            const values = [
                member.fullName,
                member.email,
                member.year,
                member.affiliation,
                member.phone || "—",
                member.club || "—"
            ];

            values.forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actions = document.createElement("td");
            actions.className = "text-nowrap";

            const editButton = document.createElement("button");
            editButton.textContent = "Edit";
            editButton.type = "button";
            editButton.className = "btn btn-sm btn-outline-light me-2";
            editButton.addEventListener("click", function () {
                editMember(index);
            });

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.type = "button";
            deleteButton.className = "btn btn-sm btn-danger";
            deleteButton.addEventListener("click", function () {
                deleteMember(index);
            });

            actions.appendChild(editButton);
            actions.appendChild(deleteButton);
            row.appendChild(actions);
            memberTable.appendChild(row);
        });
    }

    // Edit existing member.
    function editMember(index) {
        const member = members[index];
        document.getElementById("fullName").value = member.fullName;
        document.getElementById("email").value = member.email;
        document.getElementById("year").value = member.year;
        document.getElementById("affiliation").value = member.affiliation;
        document.getElementById("phone").value = member.phone || "";
        document.getElementById("club").value = member.club || "";
        editIndex = index;
        submitButton.textContent = "Update Member";
        document.getElementById("fullName").focus();
    }

    async function deleteMember(index) {
        if (confirm("Delete this club member?")) {
            try {
                await ClubPortal.api("members/" + members[index].memberId, "DELETE");
                members = await ClubPortal.api("members");
                resetForm();
                displayMembers();
                ClubPortal.message("#memberMessage", "Member deleted.", "success");
            } catch (error) {
                ClubPortal.error("#memberMessage", error);
            }
        }
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim().toLowerCase();
        const year = document.getElementById("year").value.trim();
        const affiliation = document.getElementById("affiliation").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const club = document.getElementById("club").value;
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (fullName.length < 2 || !emailPattern.test(email) || !year || affiliation.length < 2) {
            ClubPortal.message("#memberMessage", "Please enter a name, valid email, age/year, and address/affiliation.", "danger");
            return;
        }

        if (phone && !/^[+\d\s().-]{7,24}$/.test(phone)) {
            ClubPortal.message("#memberMessage", "Phone can only contain digits and normal phone punctuation.", "danger");
            return;
        }

        const duplicate = members.some(function (member, index) {
            return member.email === email && index !== editIndex;
        });
        if (duplicate) {
            ClubPortal.message("#memberMessage", "That email is already registered. Edit the existing member instead.", "danger");
            return;
        }

        const member = {
            fullName: fullName,
            email: email,
            year: year,
            affiliation: affiliation,
            phone: phone,
            club: club
        };

        try {
            submitButton.disabled = true;
            let saved;
            if (editIndex === -1) {
                saved = await ClubPortal.api("members", "POST", member);
            } else {
                saved = await ClubPortal.api("members/" + members[editIndex].memberId, "PUT", member);
            }
            // Remember only the record ID; the member data stays in the database.
            localStorage.setItem("portalLastMember", saved.memberId);
            members = await ClubPortal.api("members");
            resetForm();
            displayMembers();
            ClubPortal.message("#memberMessage", "Member saved successfully.", "success");
        } catch (error) {
            ClubPortal.error("#memberMessage", error);
        } finally {
            submitButton.disabled = false;
        }
    });

    document.getElementById("clearMember").addEventListener("click", resetForm);
    document.getElementById("exportMembers").addEventListener("click", function () {
        ClubPortal.downloadJSON("club-members.json", members);
    });

    try {
        members = await ClubPortal.api("members");
        displayMembers();
        const previous = members.find(function (member) {
            return member.memberId === localStorage.getItem("portalLastMember");
        });
        if (previous) {
            ClubPortal.message("#memberMessage", "Welcome back, " + previous.fullName + "! Your member record was retrieved from the server.", "success");
        }
    } catch (error) {
        ClubPortal.error("#memberMessage", error);
    }
});
